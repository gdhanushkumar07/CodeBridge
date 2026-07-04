import { generateStructuredProblem } from '../services/ai';
import { ParsedProblem } from '../parser/codeforces';
import { UserSettings } from '../types';

// Listen for tab updates to communicate navigation events
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    const url = tab.url;
    if (
      url.includes('codeforces.com/problemset/problem/') ||
      url.includes('codeforces.com/contest/')
    ) {
      // Send message to the content script that navigation is complete
      chrome.tabs.sendMessage(tabId, { type: 'PAGE_NAVIGATED', url }).catch(() => {
        // Silently ignore errors for tabs that aren't fully loaded or ready
      });
    }
  }
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FETCH_AI_SUMMARY') {
    const { problem, settings } = message as { problem: ParsedProblem; settings: UserSettings };
    
    // Call the AI Service and return response asynchronously
    generateStructuredProblem(problem, settings)
      .then((structuredProblem) => {
        sendResponse({ success: true, data: structuredProblem });
      })
      .catch((error) => {
        console.error('Error fetching AI summary:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error' });
      });

    return true; // Keep the message channel open for async response
  }
});
