async function getDeepgramBalance(apiKey, request = fetch) {
    if (!apiKey) return { status: 'unconfigured' };
    const get = async (path) => {
        const res = await request('https://api.deepgram.com/v1/projects' + path, {
            headers: { Authorization: 'Token ' + apiKey }, redirect: 'error', signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw Object.assign(new Error('Deepgram billing request failed'), { status: res.status });
        return res.json();
    };
    try {
        const { projects } = await get('');
        const results = await Promise.all(projects.map(async ({ project_id, name }) => {
            const { balances } = await get('/' + encodeURIComponent(project_id) + '/balances');
            return { name, balances: balances.map(({ amount, units }) => ({ amount, units })) };
        }));
        return { status: 'available', projects: results, checkedAt: Date.now() };
    } catch (error) {
        return { status: error.status === 403 ? 'forbidden' : error.status === 401 ? 'invalid' : 'unavailable' };
    }
}

module.exports = { getDeepgramBalance };
