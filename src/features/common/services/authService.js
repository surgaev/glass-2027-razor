const sessionRepository = require('../repositories/session');

const localProfile = Object.freeze({
    uid: 'default_user',
    email: '',
    displayName: 'Local profile',
    mode: 'local',
    isLoggedIn: false,
});

const profileService = {
    getCurrentUserId: () => localProfile.uid,
    getCurrentUser: () => localProfile,
    initialize: () => sessionRepository.endAllActiveSessions(),
};

sessionRepository.setAuthService(profileService);
module.exports = profileService;
