import { arduParams } from '../export.js';

// [part, observation, question, match, distractor, explanation]
export function practiceRounds(a) {
  const {pack,motor,prop,frame,esc}=a.r;
  const v={};
  arduParams(a,v);
  return {
    spec:[
      ['motor',motor.kv+' Kv','What does Kv tell you?','Speed per volt','Maximum voltage','About '+motor.kv+' revolutions per minute per volt with no load. A propeller slows the motor down.'],
      ['prop',prop.d+' × '+prop.p+' in','Which number tells you how much room the blades need?',String(prop.d),String(prop.p),'Diameter is the width of the spinning circle. Pitch is the theoretical distance travelled in one turn.'],
      ['battery',pack.S+'S · '+pack.capAh*1000+' mAh · '+pack.cRating+'C','Which marking describes stored charge?',pack.capAh*1000+' mAh',pack.cRating+'C','S counts series cells. mAh measures charge capacity. C describes a claimed discharge rate relative to capacity.'],
      ['esc',esc.iCont+' A continuous','What does this speed controller rating limit?','Current','Propeller diameter','Current heats the electronics. Check voltage, cooling and motor demand too.'],
      ['frame',frame.wheelbase+' mm','What does this frame size measure?','Across opposite motors','Height of landing gear','The wheelbase helps you estimate the available blade clearance.'],
      ['battery','XT60 · 14 AWG','Which marking identifies the connector?','XT60','14 AWG','AWG describes wire gauge. A matching connector alone cannot confirm polarity or electrical ratings.']
    ],
    tools:[
      ['battery','⚖  '+Math.round(pack.mass_g)+' g','The virtual scale shows the pack mass. Where does it count?','Total flying weight','Motor thrust','Every gram the drone carries needs lift.'],
      ['frame','⬡  ↻  ·  tip slips','The hex driver slips in the screw head.','Check the driver size','Push harder','A snug fit helps protect the screw head.'],
      ['esc','━━╍╍  ·  cut strands','The wire stripper cut some copper strands. What now?','Redo the end','Hide it under insulation','Lost strands weaken the lead. Practise with disconnected scrap wire.'],
      ['pdb','● ━ ●  ·  joined pads','Solder bridges + and − on a practice board.','Reject the joint','Accept the joint','A bridge can short the supply. Keep it disconnected.'],
      ['pdb','Ω  ·  0.1  ·  steady','The meter shows almost no resistance between + and −. What now?','Stop and inspect','Pass the board','This could indicate a short. A brief reading while capacitors charge can look different.'],
      ['pdb','⚡  LIMIT  ·  tripped','The simulated smoke stopper cuts power.','Disconnect and investigate','Bypass the limiter','The limiter detected excessive current. It cannot catch every wiring fault.'],
      ['battery','▰ 4.1   ▰ 4.1   ▰ 4.1   ▂ 3.2 V','What does this cell checker show?','One low cell','Balanced pack','The last cell is much lower. Set this simulated pack aside for inspection.']
    ],
    frame:[
      ['frame','⬡  ·  Motor mount','A screw reaches the motor windings. Which fits?','Verified shorter screw','Same screw, tighter','Use the manufacturer’s specified hardware and check clearance.'],
      ['motor','↻  ·  Blade path','Where should the motor wires sit?','Secured along the arm','Loose above the motor','Keep cables clear of moving parts and sharp edges.']
    ],
    install:[
      ['cube','↑  ·  Front','With default orientation, align the flight controller arrow with…','The nose','The left arm','The controller needs to know which way the frame faces before calibration.'],
      ['here4','◎  ·  Compass','Which location reduces magnetic interference?','Raised mast','Against power leads','Strong currents can disturb compass readings.']
    ],
    planner:[
      ['cube','Setup › Firmware','Which firmware fits this multirotor?','ArduCopter','ArduPlane','Choose firmware for the exact controller and vehicle type. This screen simulates setup only.'],
      ['frame','FRAME_CLASS = '+v.FRAME_CLASS+' · FRAME_TYPE = '+v.FRAME_TYPE,'Four motors, with two facing forward. Pick the layout.','Quad X','Hexa','The class identifies a quad. The X layout puts the nose between two arms.'],
      ['battery','BATT_CAPACITY · mAh','The practice pack is '+pack.capAh+' Ah. Select its capacity.',String(v.BATT_CAPACITY),String(v.BATT_CAPACITY/10),'One amp-hour equals 1,000 milliamp-hours.'],
      ['pdb','Meter 15.8 V · Display 14.8 V','The simulated voltage monitor reads low. Which way should its multiplier move?','Increase','Decrease','A larger multiplier raises the displayed voltage. Compare again with a trusted reference.'],
      ['rx','FS_THR_ENABLE = '+v.FS_THR_ENABLE,'When should this backup action take over?','Lost radio commands','Low GPS accuracy','Radio loss can trigger a configured response. Verify prerequisites and fallback behavior for your firmware.']
    ],
    bench:[
      ['rx','Radio signal lost · mode unchanged','Did the expected simulated return mode engage?','No, investigate','Yes, ready','Review receiver behavior, position requirements and failsafe configuration before flight.']
    ]
  };
}

export const faults=[
  ['rx','Sticks move · channel bars frozen','Receiver status says unbound. What should you check?','Radio pairing','Motor order','Verify pairing and check that every channel responds.'],
  ['motor','Test A · rear motor spins','Test A should spin the front right motor. What should you check?','Check output mapping','Reverse direction','Motor order decides which motor starts. Retest with propellers removed.'],
  ['here4','Heading jumps under load','The compass sits beside the battery leads.','Check magnetic interference','Change stick mode','Review cable routing and repeat compass checks.'],
  ['prop','Vibration after landing','A blade has a visible crack.','Retire the damaged blade','Tune the controller','Ground the drone and inspect the whole assembly before reuse.'],
  ['battery','Short hover time','The log shows a heavier camera and higher hover current.','Compare payload mass','Rebind the radio','Run the camera experiment to compare estimated endurance.'],
  ['cube','Level drone · tilted horizon','The controller arrow faces sideways.','Review board orientation','Swap motors','Correct the orientation setting and repeat calibration.'],
  ['frame','Arm moves at the joint','A fastener is missing.','Ground and inspect','Increase throttle','Check the complete frame and replace damaged hardware before testing.'],
  ['pdb','Battery display reads zero','The monitor cable is disconnected.','Check monitor connection','Change prop pitch','Verify the unpowered connection and monitor selection.'],
  ['esc','One motor silent','Its signal lead is loose.','Inspect the signal path','Recalibrate compass','Check the unpowered connection and repeat the props-off test.'],
  ['rx','Roll moves backwards','The channel bar moves left for a right command.','Review channel direction','Change motor order','Verify every stick direction after fixing the channel.'],
  ['here4','No position fix indoors','The satellite count is zero.','Check sky visibility','Change frame type','Confirm a reliable position estimate before using position modes.'],
  ['battery','Pack looks swollen','The case has expanded since storage.','Stop using the pack','Try a test flight','Keep the pack out of service and follow manufacturer safety guidance.'],
  ['motor','Rough shaft movement','With power disconnected, one bearing grinds.','Inspect the motor','Change radio mode','Inspect for debris or damage before any further testing.'],
  ['frame','Drone tips on its stand','A landing leg is bent.','Inspect the landing gear','Change battery capacity','Check all attachment points and restore a stable base.'],
  ['cube','Pre-arm warning · accelerometer','Only five faces were recorded.','Repeat all six poses','Disable the warning','Finish calibration and recheck the horizon.'],
  ['rx','Mode switch stuck','CH5 never moves but both sticks work.','Check switch assignment','Reinstall the propellers','Verify the switch range and each mode in the simulator.'],
  ['battery','Remaining charge looks wrong','A 5 Ah pack is configured as 500 mAh.','Review capacity units','Change motor direction','5 Ah corresponds to 5,000 mAh.'],
  ['prop','Blades touch in preview','The new diameter exceeds the clearance.','Review size and spacing','Raise the GPS mast','Use a compatible combination and recheck clearance.'],
  ['pdb','Intermittent telemetry power','A cable jacket is worn through at the frame.','Replace and reroute','Change GPS settings','Inspect adjacent cables and protect against abrasion.'],
  ['motor','One motor stops in simulation','This quad has lost one of four lift points.','Expect loss of control','Assume normal hover','Spare thrust alone cannot guarantee attitude control. Compare different frame layouts in the designer.']
];
