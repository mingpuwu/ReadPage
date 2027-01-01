// Newly opened panels read the current tab on startup. An existing panel
// needs the new tab ID when the toolbar icon is clicked again.
chrome.action.onClicked.addListener(({ windowId, id }) => {
  chrome.sidePanel.open({ windowId }).then(() =>
    chrome.runtime.sendMessage({ type: 'read', windowId, tabId: id }).catch(() => {})
  );
});
