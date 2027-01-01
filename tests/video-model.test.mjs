import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {videoGroups,embedURL,instagramURL} from '../video-model.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const challenges=read('challenge-catalogue.json'),videos=read('video-catalogue.json');
const fixtureChallenge={items:[
 {id:'01',title:'First',page:'challenge-01.html'},
 {id:'02',title:'Second',page:'challenge-02.html'}
]};
const entry={id:'AAAAAAAAAAA',title:'Example',kind:'long',duration:'1:00',visibility:'public'};
const reel={title:'Example reel',url:'https://www.instagram.com/trymanymaybe/reel/example_123/',visibility:'public'};
test('active catalogue covers every challenge and lists only unique, eligible public entries',()=>{
 const groups=videoGroups(challenges,videos);
 const ids=challenges.items.map(c=>c.id).sort();
 assert.deepEqual(groups.map(c=>c.id).sort(),ids);
 assert.deepEqual(videos.challenges.map(c=>c.challengeId).sort(),ids);
 const publicVideos=groups.flatMap(c=>c.videos),publicReels=groups.flatMap(c=>c.instagram);
 assert.equal(publicVideos.length,videos.challenges.flatMap(c=>c.videos).length);
 assert.equal(publicReels.length,videos.challenges.flatMap(c=>c.instagram).length);
 assert.equal(new Set(publicVideos.map(v=>v.id)).size,publicVideos.length);
 assert.equal(new Set(publicReels.map(v=>v.url)).size,publicReels.length);
});
test('empty catalogue still provides every challenge section',()=>{
 const groups=videoGroups(fixtureChallenge,{version:1,challenges:[]});
 assert.equal(groups.length,2);
 for(const g of groups){assert.equal(g.videos.length,0);assert.equal(g.instagram.length,0);}
});
test('private, unlisted, duplicate and injected IDs never reach a player',()=>{
 const d={version:1,challenges:[
  {challengeId:'01',videos:[entry,{...entry,id:'BBBBBBBBBBB',kind:'short'},entry,{...entry,id:'CCCCCCCCCCC',visibility:'private'},{...entry,id:'DDDDDDDDDDD',visibility:'unlisted'},{...entry,id:'abc" onload=alert(1)'},{...entry,id:'EEEEEEEEEEE',kind:'unknown'}]},
  {challengeId:'02',videos:[entry]}
 ]};
 const g=videoGroups(fixtureChallenge,d);
 assert.equal(g[0].videos.length,2);assert.equal(g[1].videos.length,0);
 assert.throws(()=>embedURL('../bad'));assert.ok(embedURL(entry.id).startsWith('https://www.youtube-nocookie.com/embed/'));assert.ok(embedURL(entry.id).includes('autoplay=0'));
});
test('Instagram allows only HTTPS reel/post paths',()=>{
 for(const u of ['javascript:alert(1)','https://www.instagram.com.evil.test/reel/abc/','https://user@www.instagram.com/reel/abc/','https://www.instagram.com/reel/abc/?redirect=evil','https://www.instagram.com/accounts/login/','https://www.instagram.com:123/reel/abc/'])assert.equal(instagramURL(u),false);
 assert.equal(instagramURL(reel.url),true);
});
test('only explicitly public Instagram reels are eligible, without duplicates',()=>{
 const d={version:1,challenges:[
  {challengeId:'01',instagram:[reel,reel,{...reel,url:'https://www.instagram.com/reel/private/',visibility:'followers_only'},{...reel,url:'https://www.instagram.com/reel/unknown/',visibility:undefined},{...reel,url:'javascript:alert(1)'}]},
  {challengeId:'02',instagram:[reel]}
 ]};
 const g=videoGroups(fixtureChallenge,d);
 assert.deepEqual(g[0].instagram,[reel]);assert.deepEqual(g[1].instagram,[]);
});
test('future challenge gets a section without renderer changes',()=>{
 const c=structuredClone(challenges);const next=String(Math.max(...c.items.map(item=>Number(item.id)))+1).padStart(2,'0');c.items.push({id:next,title:'Future challenge',page:'challenge-'+next+'.html'});
 const g=videoGroups(c,videos);assert.equal(g.at(-1).id,next);assert.equal(g.at(-1).videos.length,0);
});
test('static fallback and challenge deep links match the active catalogue',()=>{
 const html=fs.readFileSync(new URL('../gallery.html',import.meta.url),'utf8');
 const fallback=html.split('<!-- VIDEO FALLBACK START -->')[1]?.split('<!-- VIDEO FALLBACK END -->')[0];
 assert.ok(fallback);
 const groups=videoGroups(challenges,videos);
 for(const c of groups){
  assert.equal(fallback.split('id="videos-'+c.id+'"').length,2);
  const page=fs.readFileSync(new URL('../'+c.page,import.meta.url),'utf8');
  assert.ok(page.includes('gallery.html#videos-'+c.id));
 }
 const links=[...fallback.matchAll(/href="(https:\/\/[^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&')).sort();
 const expected=groups.flatMap(c=>[...c.videos.map(v=>'https://www.youtube.com/watch?v='+v.id),...c.instagram.map(v=>v.url)]).sort();
 assert.deepEqual(links,expected);
 assert.ok(html.includes('frame-src https://www.youtube-nocookie.com'));
 assert.ok(!html.includes('<iframe'));assert.ok(!html.includes('https://i.ytimg.com'));
});
