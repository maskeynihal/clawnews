/**
 * Fetches news from Tavily AI and combines with existing news sources
 * Combines results from Hacker News, GitHub API, Tavily AI
 * Stores combined results in news.json
 */

const axios = require('axios');
const fs = require('fs');

// File paths
const OUTPUT_FILE = 'news.json';
const SOURCES = {
    hacker: 'Hacker News',
    github: 'GitHub',
    tavily: 'Tavily AI'
};

async function fetchFromHackerNews() {
    try {
        const response = await axios.get('https://hacker-news-api.herokuapp.com/v2/cybersecurity', {
            headers: {
                'User-Agent': 'OpenClaw-News-Fetcher/1.0'
            },
            params: {
                limit: 50
            }
        });
        
        if (response.status === 200 && response.data && response.data.items) {
            return response.data.items.map(item => ({
                id: item.id,
                title: item.title,
                description: item.description || '',
                published: new Date(item.published_at).toISOString().split('T')[0],
                source: SOURCES.hacker,
                category: item.category || 'Cybersecurity',
                link: item.link || '',
                author: item.author || 'Unknown'
            }));
        } else {
            console.error('Hacker News fetch failed:', response.status);
            return [];
        }
}

async function fetchFromGitHub() {
    try {
        const response = await axios.get(`https://api.github.com/repos/${process.env.GITHUB_OWNER || 'clawnews'}/${process.env.GITHUB_REPO || 'clawnews'}/events?per_page=30`, {
            headers: {
                'User-Agent': 'OpenClaw-News-Fetcher/1.0'
            }
        });
        
        if (response.status === 200 && response.data) {
            const releaseEvents = response.data.filter(event => 
                event.type === 'ReleaseEvent' && 
                event.payload &&
                event.payload.release &&
                event.payload.release.prerelease === false
            );
            
            return releaseEvents.map(event => ({
                id: event.id,
                type: 'update',
                repository: `${event.repo.owner.login}/${event.repo.name}`,
                version: event.payload.release.tag_name,
                name: event.payload.release.name,
                description: event.payload.release.body || '',
                published: new Date(event.published_at).toISOString().split('T')[0],
                source: SOURCES.github,
                category: 'Project Update',
                link: event.html_url || ''
            }));
        } else {
            console.error('GitHub fetch failed:', response.status);
            return [];
        }
}

async function fetchFromTavily() {
    try {
        const response = await axios.post('https://api.tavily.com/search', {
            headers: {
                'User-Agent': 'OpenClaw-News-Fetcher/1.0'
            },
            json: {
                type: 'match',
                participant: 'manchester united',
                searchQuery: 'manchester united vs manchester united',
                limit: 10
            }
        });
        
        if (response.status === 200 && response.data && response.data.match) {
            const match = response.data.match;
            return [{
                id: Date.now(),
                query: 'manchester united vs manchester united',
                homeTeam: match.homeTeam,
                awayTeam: match.awayTeam,
                matchDate: match.matchDate,
                venue: match.venue,
                competition: match.competition,
                source: SOURCES.tavily,
                category: 'Match'
            }];
        } else {
            console.error('Tavily fetch failed:', response.status);
            return [];
        }
}

async function combineNews() {
    const [hackerNews, githubUpdates, tavilyMatches] = await Promise.all([
        fetchFromHackerNews(),
        fetchFromGitHub(),
        fetchFromTavily()
    ]);
    
    // Combine and deduplicate by ID
    const allNews = [
        ...hackerNews,
        ...githubUpdates,
        ...tavilyMatches
    ];
    
    // Sort by date (newest first)
    allNews.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
    
    // Remove duplicates (keep the one from Hacker News if we have it)
    const uniqueNews = allNews.filter((item, index, self) => {
        const key = `${item.source}-${item.title}`;
        return index === self.findIndex(i => 
            i.source === item.source && i.title === item.title
        );
    });
    
    // Save to file
    const newsWithMetadata = {
        updated: new Date().toISOString(),
        totalItems: allNews.length,
        sources: Object.values(SOURCES).length
    };
    
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify({
        ...newsWithMetadata,
        metadata: newsWithMetadata
    }, null, 2));
    
    console.log(`\n✅ Fetched ${allNews.length} news items from ${Object.keys(SOURCES).length} sources`);
    console.log(`\n📊 Saved to: ${OUTPUT_FILE}`);
    
    return allNews;
}

// Run the fetcher
if (require.main === module) {
    combineNews();
}
