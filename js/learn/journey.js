// Each stop records practice only. No flight settings or hardware checklists are written.
export const stops = [
  ['lift','How drones fly','Balance lift against weight','The propellers push air down. When their combined upward force matches the weight, a level drone can hover.'],
  ['parts','Meet the parts','Explore the airframe and electronics','The same part has a location, a purpose and a connection. Learning all three makes a wiring diagram much easier to read.'],
  ['spec','Read the markings','Decode real catalog numbers','Two parts can look identical and have different electrical limits. Never judge compatibility by the plug alone.'],
  ['choose','Try a design change','Compare weight, lift and flight time','Every extra gram needs more thrust. The motor, propeller, battery and airframe work as a team.'],
  ['tools','Prepare the tools','Try seven virtual tools','Practice recognizing a problem before you commit to a real connection. All examples here are simulated.'],
  ['frame','Build the frame','Align and secure a motor','A motor mount has to fit, clear the moving parts and keep the cables away from the propeller.'],
  ['install','Install electronics','Fit the board, sensors and radio','Orientation, vibration and nearby electronics affect what the flight controller senses.'],
  ['wire','Trace the wires','Follow power and signals','Power delivers energy. A signal tells a device what to do. A data link can carry messages in both directions.'],
  ['planner','Set up Mission Planner','Set up a simulated controller','The firmware needs the actual frame geometry and hardware settings to send commands to the right outputs.'],
  ['radio','Calibrate the radio','Move sticks and verify switches','Binding pairs the radios. Calibration teaches the controller the range of each command.'],
  ['sensors','Calibrate sensors','Turn the drone through six poses','The accelerometer senses gravity when still. The compass uses the surrounding magnetic field to help estimate heading.'],
  ['bench','Check before flight','Test outputs with virtual props removed','A motor can spin correctly but respond to the wrong command. Check position and direction separately.'],
  ['fly','Your first hover','Climb, hold and land','In altitude hold, the middle of the throttle range requests a steady height. This exercise uses a simulated controller.'],
  ['repair','Troubleshoot & maintain','Investigate a fault and fix it','A symptom can have several causes. Look at the evidence, change one thing and check the result.'],
];
// One continuous workshop. Other activities are available from the step picker.
export const path = ['frame','install','wire','planner','radio','sensors','bench','fly'];
export const resumeStep = state => {
  const remaining=path.filter(k=>!state.done.includes(k));
  return remaining.includes(state.current) ? state.current : remaining[0];
};
export const journeyKey='ldb.firstDrone.v1';
export function loadJourney(){
  let saved;
  try { saved=JSON.parse(localStorage.getItem(journeyKey)); } catch {}
  const valid=id=>stops.some(s=>s[0]===id);
  return {current:valid(saved?.current)?saved.current:'lift',
    done:[...new Set(Array.isArray(saved?.done)?saved.done.filter(valid):[])],
    repairs:Array.isArray(saved?.repairs)?saved.repairs.filter(Number.isInteger):[],
    rounds:saved?.rounds && typeof saved.rounds==='object'?saved.rounds:{}};
}
export function saveJourney(state){
  try { localStorage.setItem(journeyKey,JSON.stringify(state)); return true; } catch { return false; }
}
export function forceAt(a,percent){
  const op=a.unit.at(percent/100,a.r.pack.S*a.r.pack.chem.vNom);
  return {...op,ratio:op.thrust_g*a.rotors.length/(a.mp.mass*1000)};
}
export const names={frame:'Frame',gear:'Landing gear',motor:'Motor',prop:'Propeller',battery:'Battery',pdb:'Power board',esc:'Speed controller',cube:'Flight controller',here4:'GPS & compass',rx:'Radio receiver',sik:'Telemetry radio',ubec:'Voltage regulator',cubeid:'Remote ID',gpsmast:'GPS mast'};
