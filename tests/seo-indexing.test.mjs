import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base='https://peopleoverpower.pages.dev';
const pages=[
 'index.html',
 'pages/petition.html',
 'pages/open-letter.html',
 'pages/grassroots-support.html',
 'pages/research.html',
 'pages/combined-contributions.html',
 'pages/transactions.html',
 'pages/business-directory.html',
 'pages/jeff-pac.html',
 'pages/jeffries-victory-fund.html',
 'pages/jeffries-majority-fund.html',
 'pages/jeffries-for-congress.html',
 'pages/jeffries-clark-victory-fund.html',
 'pages/defend-the-vote-leadership-fund.html',
 'pages/jeffries-clark-aguilar-victory-fund.html',
 'pages/jeffries-battleground-protection-fund.html',
 'pages/schumer-combined-contributions.html',
 'pages/schumer-transactions.html',
 'pages/friends-of-schumer-pac.html',
 'pages/impact-pac.html',
 'pages/smp-pac.html'
];

test('all public HTML pages expose indexable metadata and a canonical URL',()=>{
 for(const file of pages){
   const html=read(file);
   assert.match(html,/<meta name="description" content="[^"]+">/,file+' has a meta description');
   assert.match(html,/<meta name="robots" content="index,follow,max-image-preview:large">/,file+' explicitly allows indexing');
   const expected=file==='index.html'?base+'/':base+'/'+file;
   assert(html.includes('<link rel="canonical" href="'+expected+'">'),file+' has the expected canonical URL');
 }
});

test('robots.txt allows crawling and advertises the sitemap',()=>{
 const robots=read('robots.txt');
 assert.match(robots,/User-agent:\s*\*/);
 assert.match(robots,/Allow:\s*\//);
 assert(robots.includes('Sitemap: '+base+'/sitemap.xml'));
 assert.doesNotMatch(robots,/Disallow:\s*\//);
});

test('sitemap lists every intended public page and no private data paths',()=>{
 const sitemap=read('sitemap.xml');
 for(const file of pages){
   const expected=file==='index.html'?base+'/':base+'/'+file;
   assert(sitemap.includes('<loc>'+expected+'</loc>'),file+' is listed in the sitemap');
 }
 assert.doesNotMatch(sitemap,/\/data\//);
 assert.doesNotMatch(sitemap,/\/functions\//);
 assert.doesNotMatch(sitemap,/\/documents\//);
 assert.doesNotMatch(sitemap,/\/tests\//);
});


test('all public HTML pages include the Cloudflare Web Analytics beacon',()=>{
 for(const file of pages){
   const html=read(file);
   assert(html.includes('https://static.cloudflareinsights.com/beacon.min.js'),file+' loads the Cloudflare Web Analytics beacon');
   assert.match(html,/data-cf-beacon=(?:'[^']*"token"[^']*'|"[^"]*token[^"]*")/,file+' includes a Cloudflare Web Analytics token');
 }
});
