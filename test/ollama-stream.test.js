const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { createStreamingLLM } = require('../src/features/common/ai/providers/ollama');

test('local Ask decodes split UTF-8 and propagates cancellation before HTTP end', {timeout: 10000}, async t => {
    let count = 0;
    let cancelled;
    const closed = new Promise(resolve => { cancelled = resolve; });
    const text = 'Привет';
    const line = Buffer.from(JSON.stringify({message: {content: text}}) + '\n');
    const server = http.createServer((req, res) => {
        res.writeHead(200);
        if (++count === 2) {
            res.on('close', cancelled);
            res.write(line);
            return;
        }
        const split = line.indexOf(Buffer.from(text)) + 1;
        res.write(line.subarray(0, split));
        setImmediate(() => res.end(Buffer.concat([line.subarray(split), Buffer.from('{"done":true}')])));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
    const llm = createStreamingLLM({model:'test', baseUrl:'http://127.0.0.1:' + server.address().port});
    const full = async () => new Response((await llm.streamChat([])).body).text();
    const expected = 'data: {"choices":[{"delta":{"content":"Привет"}}]}\n\ndata: [DONE]\n\n';
    assert.equal(await full(), expected);
    const reader = (await llm.streamChat([])).body.getReader();
    assert.equal((await reader.read()).done, false);
    await reader.cancel();
    await closed;
    assert.equal(await full(), expected);
});
