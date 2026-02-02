#!/usr/bin/env python3
"""
OpenClaw News Fetcher
Fetches news from multiple sources and combines into structured JSON
"""

import asyncio
import json
import os
import argparse
from datetime import datetime, timezone
import aiohttp

# Configuration
OUTPUT_FILE = "news.json"
LOG_FILE = "news.log"
CACHE_DURATION = 300  # 5 minutes cache for each source

async def fetch_hacker_news(session):
    """Fetch cybersecurity and tech news from Hacker News API"""
    url = "https://hacker-news-api.herokuapp.com/v2/cybersecurity"
    params = {"limit": 50}
    
    try:
        async with session.get(url, params=params) as response:
            if response.status == 200:
                data = await response.json()
                if data and data.items:
                    return [{
                        "id": item["id"],
                        "title": item.get("title", ""),
                        "description": item.get("description", ""),
                        "source": "Hacker News",
                        "link": item.get("link", ""),
                        "published": item.get("published_at", ""),
                        "category": item.get("category", "cybersecurity")
                    } for item in data.items]
            return []
    except Exception as e:
        await log_error(f"Hacker News fetch failed: {e}")

async def fetch_github_updates(session):
    """Fetch OpenClaw project updates from GitHub API"""
    owner = "maskeynihal"
    repos = ["clawnews", "mail", "nihal.com.np", "openclaw", "tavily-python", "tavily_search"]
    results = []
    
    for repo in repos:
        try:
            async with session.get(f"https://api.github.com/repos/{owner}/{repo}/events?per_page=10") as response:
                if response.status == 200:
                    for event in response.data:
                        if event.get("type", "") == "PushEvent":
                            commit = event.get("payload", {}).get("commits", [{}])[-1]
                            if commit:
                                results.append({
                                    "id": event["id"],
                                    "title": f"Updated {repo}",
                                    "description": f"Pushed {commit.get('id', 'Unknown')[:8]} - {commit.get('message', 'Unknown')[:100]}",
                                    "source": "GitHub",
                                    "link": f"https://github.com/{owner}/{repo}/commit/{commit.get('id', '')}",
                                    "published": event["created_at"],
                                    "category": "Project Update"
                                })
            
            # Only get recent updates (last 30 events)
            if len(results) > 30:
                results = results[-30:]
        
    return results

async def fetch_tavily_news(session):
    """Fetches sports news from Tavily AI"""
    query = "manchester united vs manchester united"
    
    try:
        async with session.get("https://api.tavily.com/search", params={
            "type": "match",
            "participant": "manchester united",
            "searchQuery": query
        }) as response:
            if response.status == 200:
                match = response.get("match", {})
                if match:
                    return [{
                        "id": f"tavily-{datetime.now().timestamp()}",
                        "title": f"Match Query: {query}",
                        "home_team": match.get("homeTeam", {}),
                        "away_team": match.get("awayTeam", {}),
                        "match_date": match.get("matchDate", ""),
                        "venue": match.get("venue", ""),
                        "competition": match.get("competition", ""),
                        "source": "Tavily"
                    }]
            return []
    except Exception as e:
        await log_error(f"Tavily fetch failed: {e}")

async def log_error(message):
    """Logs error to file and console"""
    timestamp = datetime.now(timezone.utc).isoformat()
    error_log = {
        "timestamp": timestamp,
        "source": "News Fetcher",
        "level": "ERROR",
        "message": message
    }
    
    # Console output
    print(f"[{timestamp}] {error_log['level']}: {error_log['message']}")
    
    # Save to log file
    with open(LOG_FILE, 'a') as f:
        logs = json.load(LOG_FILE, 'r') if os.path.exists(LOG_FILE) else []
        logs.append(error_log)
        json.dump(logs, f, indent=2)

async def combine_sources(session):
    """Combines news from all sources"""
    print(f"\n🔄 Fetching news from all sources...")
    
    # Fetch from all sources in parallel
    results = await asyncio.gather(
        fetch_hacker_news(session),
        fetch_github_updates(session),
        fetch_tavily_news(session)
    )
    
    # Flatten and sort by date
    all_news = []
    for source_result in results:
        all_news.extend(source_result)
    
    # Sort by published date (newest first)
    all_news.sort(key=lambda x: datetime.fromisoformat(x.get("published", "")), reverse=True)
    
    # Add metadata
    enriched_news = []
    for i, item in enumerate(all_news[:100]):  # Only top 100 items
        enriched_item = {
            **"id"**: item.get("id", f"news-{i}"),
            **"query"**: item.get("title", ""),
            **"source"**: item.get("source", "Hacker News"),
            **"category"**: item.get("category", ""),
            **"published"**: item.get("published", ""),
            **"link"**: item.get("link", "")
        }
        enriched_news.append(enriched_item)
    
    # Save to file
    with open(OUTPUT_FILE, 'w') as f:
        json.dump(enriched_news, f, indent=2)
    
    # Update timestamp in metadata
    metadata = {
        "updated": datetime.now(timezone.utc).isoformat(),
        "total_items": len(enriched_news),
        "sources": {
            "hacker_news": "https://hacker-news-api.herokuapp.com/v2/cybersecurity",
            "github": "https://api.github.com/repos",
            "tavily": "https://api.tavily.com/search"
        }
    }
    
    # Console output
    print(f"\n{'updated': metadata['updated'], 'total_items': metadata['total_items']}")
    print(f"\n✅ Fetched {metadata['total_items']} news items from {len(metadata['sources'])} sources")
    print(f"\n📄 Saved to: {OUTPUT_FILE}")
    print(f"\n🔍 Sources: Hacker News, GitHub, Tavily")
    
    return enriched_news

async def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(description="OpenClaw News Fetcher")
    parser.add_argument("--refresh", action="store_true", help="Force refresh all news sources")
    args = parser.parse_args()
    
    # Run fetcher
    enriched_news = await combine_sources(None)
    
    # Return count
    print(f"\n📊 Total news items: {len(enriched_news)}")

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
