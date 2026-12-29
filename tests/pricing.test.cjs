const assert=require("node:assert/strict");
const {test}=require("node:test");
const {game}=require("./helpers/game.cjs");
const saved=require("./fixtures/hollow-stands-v043.json");
const change=(g,id,n)=>{g.element(id).value=String(n);g.element(id).onchange();};
test("legacy park gets $5 defaults, new prices persist and invalid values are rejected",()=>{
  const g=game(saved,()=>.5,{record:false});
  assert.equal(g.api.parkPayload().ticketPrice,5);
  change(g,"ticketPrice",12);change(g,"concessionPrice",8);
  assert.equal(g.api.parkPayload().ticketPrice,12);
  assert.equal(g.api.parkPayload().concessionPrice,8);
  assert.equal(JSON.parse(g.storage.get("svs01")).ticketPrice,12);
  assert.match(g.element("openGates").textContent,/\$12/);
  change(g,"ticketPrice",51);assert.equal(g.api.parkPayload().ticketPrice,12);
  const restored=game(JSON.parse(g.storage.get("svs01")),()=>.5,{record:false});
  assert.equal(restored.element("concessionPrice").value,"8");
});
test("paid prices lock at gates and purchases charge the game price",()=>{
  const g=game({...saved,gameMinutes:5,ticketPrice:9,concessionPrice:7},()=>.5,{record:false});
  g.api.startFanTest();
  const fans=g.api.fanState().fans;
  change(g,"ticketPrice",20);change(g,"concessionPrice",35);
  for(let s=0;s<360&&g.api.fanState().fanActive;s++)g.api.advanceFans(1);
  assert.ok(fans.every(f=>f.paid&&f.admissionPaid===9));
  const customers=fans.filter(f=>f.foodPurchases>0);
  assert.ok(customers.length>0);
  assert.ok(customers.every(f=>f.foodSpent===7*f.foodPurchases));
});
test("overpriced food is skipped; costly tickets reduce turnout",()=>{
  const g=game({...saved,gameMinutes:5,ticketPrice:50,concessionPrice:50},()=>.5,{record:false});
  g.api.startFanTest();const fans=g.api.fanState().fans;
  assert.equal(fans.length,20);
  for(let s=0;s<360&&g.api.fanState().fanActive;s++)g.api.advanceFans(1);
  assert.ok(fans.some(f=>f.reportedFoodPrice));
  assert.ok(fans.every(f=>!f.foodPurchases));
});
test("an expensive menu does not trigger price complaints where no food stand is reachable",()=>{
  const g=game(undefined,()=>.5,{record:false});
  g.api.buildFanDemo();change(g,"concessionPrice",50);g.api.startFanTest();
  const fans=g.api.fanState().fans;
  for(let s=0;s<120;s++)g.api.advanceFans(1);
  assert.ok(fans.every(f=>!f.reportedFoodPrice));
});
