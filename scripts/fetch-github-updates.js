/**
 * Fetches GitHub project updates
 * Endpoint: https://api.github.com/repos/{owner}/{repo}/events
 */

const axios = require('axios');

async function fetchGitHubUpdates(owner, repo) {
    try {
        const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}/events?per_page=20`, {
            timeout: 15000,
            headers: {
                'User-Agent': 'OpenClaw-News-Fetcher/1.0'
            }
        });
        
        if (response.status === 200 && response.data) {
            const updates = response.data.filter(event => 
                event.type === 'ReleaseEvent' && 
                event.payload &&
                event.payload.release &&
                event.payload.release.prerelease === false
            );
            
            return updates.map(event => ({
                id: event.id,
                type: 'update',
                repository: `${event.repo.owner.login}/${event.repo.name}`,
                version: event.payload.release.tag_name,
                name: event.payload.release.name,
                description: event.payload.release.body || '',
                published: new Date(event.published_at).toISOString().split('T')[0]
            }));
        } else {
            console.error('Failed to fetch GitHub updates:', response.status);
            return [];
        }
}

module.exports = { fetchGitHubUpdates };
