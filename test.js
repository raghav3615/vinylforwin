const { MediaSessions } = require('windows-media-sessions');
console.log(Object.keys(MediaSessions));
MediaSessions.on('update', (session) => {
    console.log('Update:', session);
    process.exit(0);
});
console.log('Waiting for session update...');
