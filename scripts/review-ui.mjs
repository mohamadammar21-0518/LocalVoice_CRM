import 'dotenv/config';
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const origin = process.env.UI_REVIEW_ORIGIN ?? 'http://localhost:3000';
if (!['localhost','127.0.0.1'].includes(new URL(origin).hostname)) throw new Error('Use local UI only');
await mkdir('training/reports/ui-review', {recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  await page.goto(origin);
  await page.getByPlaceholder('Username',{exact:true}).fill(process.env.LOCAL_ADMIN_USERNAME ?? 'admin');
  await page.getByPlaceholder('Password',{exact:true}).fill(process.env.LOCAL_ADMIN_PASSWORD);
  await page.getByRole('button',{name:'Enter your workspace'}).click();
  await page.getByRole('navigation',{name:'Primary navigation'}).waitFor();
  const results=[];
  for (const [tab,label] of [['voice','Voice'],['contacts','Contacts'],['tasks','Follow-ups'],['studio','Templates & Studio'],['overview','Overview'],['admin','Users'],['salesforce','Salesforce'],['hubspot','HubSpot']]) {
    const nav=page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:label,exact:true});
    if (!await nav.count()) continue;
    await nav.click();
    await page.waitForTimeout(800);
    await page.screenshot({path:`training/reports/ui-review/${tab}.png`,fullPage:true});
    results.push({tab,viewport:'desktop',overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)});
    if (tab === 'voice') {
      await page.getByRole('button',{name:'Show my contacts',exact:false}).click();
      await expect(page.getByRole('textbox',{name:'Transcript',exact:true})).toHaveValue('Show my contacts');
      await expect(page.getByRole('button',{name:'Get CRM answer',exact:true})).toBeEnabled();
      await page.getByRole('textbox',{name:'Transcript',exact:true}).fill('');
      await page.getByText('Recognition settings',{exact:true}).click();
      await expect(page.getByRole('radio',{name:'Accurate (Whisper)',exact:true})).toBeVisible();
      await page.screenshot({path:'training/reports/ui-review/voice-settings.png',fullPage:true});
      await page.getByText('Recognition settings',{exact:true}).click();
    }
    if (tab === 'studio') {
      await page.getByRole('textbox',{name:'Search CRM templates'}).fill('recruitment');
      await expect(page.locator('.studio-template')).toHaveCount(1);
      await page.locator('.studio-template').click();
      await expect(page.getByRole('heading',{name:'Review your CRM blueprint'})).toBeVisible();
      await page.screenshot({path:'training/reports/ui-review/template-review.png',fullPage:true});
    }
  }
  await page.setViewportSize({width:390,height:844});
  for (const [tab,label] of [['voice','Voice'],['studio','Templates & Studio'],['contacts','Contacts'],['tasks','Follow-ups']]) {
    await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:label,exact:true}).click();
    await page.waitForTimeout(400);
    await page.screenshot({path:`training/reports/ui-review/${tab}-mobile.png`,fullPage:true});
    results.push({tab,viewport:'mobile',overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)});
  }
  await writeFile('training/reports/ui-review/layout.json',JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
  if(results.some(r=>r.overflow)) process.exitCode=1;
} finally {await browser.close();}
