/**
 * Fetches cybersecurity news from Hacker News API
 * Endpoint: https://hacker-news-api.herokuapp.com/v2/cybersecurity
 */

const axios = require('axios');

async function fetchHackerNews() {
    try {
        const response = await axios.get('https://hacker-news-api.herokuapp.com/v2/cybersecurity', {
            timeout: 10000,
            headers: {
                'User-Agent': 'OpenClaw-News-Fetcher/1.0'
            }
        });
        
        if (response.status === 200 && response.data && response.data.items) {
            return response.data.items.map(item => ({
                id: item.id,
                title: item.title,
                description: item.description || '',
                published: new Date(item.published_at).toISOString(),
                source: 'Hacker News',
                category: item.category || 'Cybersecurity',
                link: item.link || '',
                author: item.author || 'Unknown',
                summary: item.summary || ''
            }));
        } else {
            console.error('Failed to fetch Hacker News:', response.status, response.statusText);
            return [];
        }
}

module.exports = { fetchHackerNews };
