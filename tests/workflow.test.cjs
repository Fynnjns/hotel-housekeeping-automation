const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const wf = JSON.parse(fs.readFileSync(path.join(root, 'workflows', 'hotel-automation.json'), 'utf8'));
const getCode = name => wf.nodes.find(n => n.name === name).parameters.jsCode;
const lines = fs.readFileSync(path.join(root, 'samples', 'bookings.csv'), 'utf8').trim().split(/\r?\n/);
const keys = lines.shift().split(',');
const rows = lines.map(line => Object.fromEntries(line.split(',').map((v, i) => [keys[i], v])));
const planner = new Function('$input', getCode('Validate & Schedule Cleaning'));
const prepare = new Function('$input', getCode('Prepare Calendar Events').replace('PASTE_DEMO_CALENDAR_ID_HERE','test@group.calendar.google.com'));
const reconcile = new Function('$input', '$', getCode('Decide Create or Update'));

function run(input, existing = new Set()) {
  const plan = planner({all: () => input.map(json => ({json}))});
  const prepared = prepare({all: () => plan});
  const responses = prepared.map(({json:p}) => ({
    json: existing.has(p.eventId) ? {
      statusCode: 200, body: {extendedProperties: {private: {hotelDemo:'housekeeping-n8n', bookingId:p.booking_id}}}
    } : {statusCode:404}
  }));
  const actions = reconcile({all:() => responses}, () => ({itemMatching:i => prepared[i]}));
  return {plan:plan.map(x=>x.json), actions:actions.map(x=>x.json)};
}

const first = run(rows);
assert.equal(first.plan.length,10);
assert.equal(first.actions.length,8);
assert(first.actions.every(x=>x.method==='POST'));
assert.equal(first.plan.find(x=>x.booking_id==='BK-1005').task_status,'CANCELLED');
assert.equal(first.plan.find(x=>x.booking_id==='BK-1006').task_status,'ON_HOLD');
const existing = new Set(first.actions.map(x=>x.body.id));
const repeat=run(rows,existing);
assert.equal(repeat.actions.length,8);assert(repeat.actions.every(x=>x.method==='PATCH'));
assert.deepEqual(first.plan,repeat.plan);
const confirm=rows.map(r=>r.booking_id==='BK-1006'?{...r,booking_status:'CONFIRMED'}:r);
const confirmed=run(confirm,existing);
assert.equal(confirmed.actions.length,9);
assert.equal(confirmed.actions.find(x=>x.booking_id==='BK-1006').method,'POST');
existing.add('hk1006');
const cancel=confirm.map(r=>r.booking_id==='BK-1006'?{...r,booking_status:'CANCELLED'}:r);
assert.equal(run(cancel,existing).actions.find(x=>x.booking_id==='BK-1006').body.transparency,'transparent');
assert.equal(run(rows,existing).actions.find(x=>x.booking_id==='BK-1006').body.transparency,'transparent');
const move=rows.map(r=>r.booking_id==='BK-1010'?{...r,check_out:'2027-01-11'}:r);
assert.equal(run(move,existing).actions.find(x=>x.booking_id==='BK-1010').body.start.dateTime,'2027-01-11T11:00:00');
const invalid=rows.map(r=>r.booking_id==='BK-1010'?{...r,check_out:'2027-01-07'}:r);
assert.equal(run(invalid,existing).plan.find(x=>x.booking_id==='BK-1010').task_status,'REVIEW');
assert.equal(run(invalid,existing).actions.find(x=>x.booking_id==='BK-1010').body.transparency,'transparent');
assert.throws(()=>run([...rows,rows[0]]),/duplicate/);
assert.throws(()=>run([{room:'101'}]),/without booking_id/);
const overlap=rows.map(r=>r.booking_id==='BK-1004'?{...r,check_in:'2027-01-04'}:r);
assert.equal(run(overlap).plan.filter(x=>['BK-1001','BK-1004'].includes(x.booking_id)&&x.task_status==='REVIEW').length,2);
assert.equal(run(Array.from({length:6},(_,i)=>({...rows[0],booking_id:'BK-'+(2000+i),room:String(301+i),room_type:'Suite'}))).plan.filter(x=>x.task_status==='SCHEDULED').length,4);
assert(wf.nodes.find(n=>n.name==='Read Housekeeping Plan').executeOnce===true);
assert.equal(wf.active,false);
console.log('PASS: planning, idempotency, confirmation, cancellation, pending, rescheduling, invalid dates, duplicate IDs, missing IDs, overlap and capacity');

