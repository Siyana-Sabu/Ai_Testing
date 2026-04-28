let activeBrowser = null;

function setActiveBrowser(browser) {
  activeBrowser = browser;
}

async function stopActiveBrowser() {
  if (activeBrowser) {
    console.log("🛑 Stopping active browser...");
    try {
      await activeBrowser.close();
    } catch (e) {
      console.error("⚠️ Error closing browser:", e.message);
    }
    activeBrowser = null;
  }
}

module.exports = { setActiveBrowser, stopActiveBrowser };
