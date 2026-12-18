import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRoom} from '../public/next-room.js';
test('picks prefetch early and appear from ten seconds, without staging a detour',()=>{let prepared=0;const room={remember(){},prepare(){prepared++;},panel:{hidden:true},pending:null};const track={id:'1'};NextRoom.prototype.update.call(room,track,.5,180,0,0);assert.equal(prepared,0);NextRoom.prototype.update.call(room,track,2,180,0,0);assert.equal(prepared,1);assert.equal(room.panel.hidden,true);NextRoom.prototype.update.call(room,track,10,180,0,0);assert.equal(room.panel.hidden,false);assert.equal(room.pending,null);});
test('local audio does not expose irrelevant library choices',()=>{const room={remember(){},prepare(){},panel:{hidden:true}};NextRoom.prototype.update.call(room,{local:'blob:test'},12,100,0,0);assert.equal(room.panel.hidden,true);});
