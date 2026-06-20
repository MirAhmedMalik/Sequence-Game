const puppeteer = require('puppeteer');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    // Catch all console logs
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
    page.on('pageerror', err => console.log('BROWSER ERROR:', err.toString()));
    
    console.log("Navigating to localhost:3000...");
    try {
        await page.goto('http://localhost:3000');
        
        console.log("Waiting for btn-play-bots...");
        await page.waitForSelector('#btn-play-bots', { timeout: 2000 });
        
        console.log("Clicking Play vs Bots...");
        await page.click('#btn-play-bots');
        
        // Wait a bit to see if anything errors
        await new Promise(r => setTimeout(r, 2000));
        
        console.log("Clicking Create Room...");
        await page.click('#btn-create-room');

        await new Promise(r => setTimeout(r, 2000));
    } catch(e) {
        console.error("Test Script Error:", e.message);
    }
    await browser.close();
})();
