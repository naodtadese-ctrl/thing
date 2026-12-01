// Posen fuer die Strichfiguren. Winkel in Grad (0 = rechts, 90 = unten, -90 = oben), Boden bei y = 170
(function () {
  const VH = [0, -95, 300, 290];
  const rig = (ank, a, extra) => {
    const r = a * Math.PI / 180;
    return Object.assign({ hip: [ank[0] + 94 * Math.cos(r), ank[1] - 94 * Math.sin(r)], t: -a, La: [180 - a, 180 - a], fo: 70 }, extra);
  };
  const stand = o => Object.assign({ hip: [150, 74], t: -90, L: [150, 166], A: [153, 88] }, o);
  const push = (ank, a, hand, e) => rig(ank, a, Object.assign({ A: hand }, e));
  const hang = o => Object.assign({ hip: [150, 63], t: -90, A: [150, -55], La: [88, 92] }, o);
  const DB = ["db", "near"];
  const P = {};

  P.Incline_Push_Up = 0;
  P["Incline_Push-Up"] = { props: [["box", 140, 125, 65, 45]], keys: [push([60, 155], 41, [170, 125]), push([60, 155], 22, [170, 125])] };
  P.Pushups = { keys: [push([40, 152], 19, [178, 168]), push([40, 152], 5, [178, 168])] };
  P["Push-Ups_-_Close_Triceps_Position"] = { keys: [push([40, 152], 19, [172, 168]), push([40, 152], 5, [172, 168])] };
  P["Push-Ups_With_Feet_Elevated"] = { props: [["box", 12, 118, 70, 52]], keys: [push([55, 105], 1, [201, 168]), push([55, 105], -14, [197, 168])] };
  P["Single-Arm_Push-Up"] = { keys: [push([40, 152], 19, [178, 168], { A2a: [178, 178] }), push([40, 152], 5, [178, 168], { A2a: [178, 178] })] };

  P.Superman = { keys: [
    { hip: [110, 163], t: 0, Aa: [0, 0], La: [180, 180], fo: 180 },
    { hip: [110, 163], t: -12, hd: -8, Aa: [-18, -18], La: [196, 196], fo: 180 }] };
  P["One-Arm_Dumbbell_Row"] = { props: [["box", 195, 125, 70, 45], DB], keys: [
    { hip: [118, 92], t: -22, L: [135, 166], A: [168, 138], A2: [205, 125] },
    { hip: [118, 92], t: -22, L: [135, 166], A: [150, 100], A2: [205, 125] }] };

  P["Scapular_Pull-Up"] = { v: VH, ground: true, props: [["bar", 105, -55, 195]], keys: [hang(), hang({ hip: [150, 57] })] };
  const pu = { v: VH, props: [["bar", 105, -55, 195]], keys: [hang(), hang({ hip: [150, 8], La: [85, 120] })] };
  P["Chin-Up"] = pu; P.Pullups = pu; P["Wide-Grip_Rear_Pull-Up"] = { v: VH, props: [["bar", 80, -55, 220]], keys: pu.keys };

  P.Bodyweight_Squat = { keys: [stand(), { hip: [100, 118], t: -58, L: [150, 166], A: [195, 78] }] };
  P.Bodyweight_Walking_Lunge = { keys: [stand(), { hip: [140, 118], t: -88, L: [188, 166], L2: [92, 152], fo2: 70, A: [150, 86] }] };
  P.Dumbbell_Squat = { props: [DB], keys: [stand({ A: [165, 40] }), { hip: [100, 118], t: -58, L: [150, 166], A: [150, 68] }] };
  P.Split_Squat_with_Dumbbells = { props: [["box", 15, 128, 60, 42], DB], keys: [
    { hip: [128, 80], t: -88, L: [170, 164], L2: [62, 122], fo2: 175, A: [130, 92] },
    { hip: [132, 124], t: -88, L: [170, 164], L2: [62, 122], fo2: 175, A: [134, 138] }] };
  P.Dumbbell_Step_Ups = { v: [0, -75, 300, 265], props: [["box", 160, 122, 75, 48], DB], keys: [
    { hip: [150, 76], t: -90, L: [178, 114], L2: [140, 166], A: [152, 92] },
    { hip: [185, 28], t: -90, L: [185, 114], L2: [172, 88], A: [188, 42] }] };
  P.Dumbbell_Rear_Lunge = { props: [DB], keys: [stand(), { hip: [140, 112], t: -88, L: [165, 164], L2: [92, 150], fo2: 70, A: [143, 124] }] };

  P.Butt_Lift_Bridge = { keys: [
    { hip: [115, 157], t: 180, L: [180, 164], A: [125, 166] },
    { hip: [115, 118], t: 134, L: [180, 164], A: [135, 166] }] };
  P.Single_Leg_Glute_Bridge = { keys: [
    { hip: [115, 157], t: 180, L: [180, 164], L2: [195, 70], A: [125, 166] },
    { hip: [115, 118], t: 134, L: [180, 164], L2: [195, 70], A: [135, 166] }] };
  P["Stiff-Legged_Dumbbell_Deadlift"] = { props: [DB], keys: [stand({ A: [154, 88] }), { hip: [112, 88], t: -12, L: [150, 166], A: [168, 138] }] };
  P["Kettlebell_One-Legged_Deadlift"] = { props: [DB], keys: [stand({ A: [153, 92] }), { hip: [118, 80], t: -4, L: [150, 166], L2a: [178, 178], A: [172, 140] }] };

  P.Dead_Bug = { keys: [
    { hip: [150, 162], t: 180, L: [196, 114], L2: [196, 114], A: [98, 96], A2: [98, 96] },
    { hip: [150, 162], t: 180, L: [236, 156], L2: [196, 114], A: [98, 96], A2: [32, 162] }] };
  P.Plank = { keys: [rig([45, 152], 9, { A: [221, 166] }), rig([45, 152], 7, { A: [221, 166] })] };
  P.Side_Bridge = { keys: [
    { hip: [118, 162], t: -18, L: [30, 166], A: [196, 166] },
    { hip: [115, 150], t: -20, L: [28, 166], A: [196, 166] }] };
  P.Russian_Twist = { props: [DB], keys: [
    { hip: [120, 158], t: -118, L: [185, 148], A: [150, 106] },
    { hip: [120, 158], t: -118, L: [185, 148], A: [122, 122] }] };
  P.Hanging_Leg_Raise = { v: VH, props: [["bar", 105, -55, 195]], keys: [hang({ La: undefined, L: [150, 157] }), hang({ La: undefined, L: [242, 64] })] };
  P.Hanging_Pike = { v: VH, props: [["bar", 105, -55, 195]], keys: [hang({ La: undefined, L: [150, 157] }), hang({ La: undefined, t: -100, L: [214, -6] })] };

  P.Side_Lateral_Raise = { props: [DB], keys: [
    { hip: [150, 74], t: -90, L: [162, 166], L2: [138, 166], A: [168, 90], A2: [132, 90] },
    { hip: [150, 74], t: -90, L: [162, 166], L2: [138, 166], A: [216, 22], A2: [132, 90] }] };
  P["Dumbbell_One-Arm_Shoulder_Press"] = { v: [0, -60, 300, 260], props: [DB], keys: [stand({ A: [156, -8] }), stand({ A: [152, -44] })] };
  P.Handstand_Push_Ups = 0;
  P["Handstand_Push-Ups"] = { v: VH, props: [["wall", 146, -80]], keys: [
    { hip: [112, 52], t: 90, L: [124, -42], A: [112, 168], fo: -80 },
    { hip: [114, 98], t: 90, L: [126, 4], A: [112, 168], fo: -80 }] };

  // ---- Mobilitaet ----
  P.Cat_Stretch = { keys: [
    { hip: [85, 108], t: -10, sp: 30, hd: 25, L: [40, 164], fo: 180, A: [140, 166] },
    { hip: [85, 108], t: 10, sp: -30, hd: -25, L: [40, 164], fo: 180, A: [140, 166] }] };
  P.Childs_Pose = { keys: [
    { hip: [100, 146], t: -5, hd: 20, L: [94, 166], fo: 180, A: [232, 166] },
    { hip: [100, 150], t: 4, hd: 20, L: [94, 166], fo: 180, A: [232, 166] }] };
  P.Worlds_Greatest_Stretch = { keys: [
    { hip: [130, 134], t: -40, L: [186, 166], L2: [50, 156], fo2: 70, A: [176, 166], A2: [176, 166] },
    { hip: [132, 128], t: -55, hd: -20, L: [186, 166], L2: [50, 156], fo2: 70, A: [178, 36], A2: [174, 156] }] };
  P.Kneeling_Hip_Flexor = { v: [0, -75, 300, 265], keys: [
    { hip: [118, 118], t: -90, L: [188, 166], L2: [56, 166], fo2: 180, A: [138, 76] },
    { hip: [132, 122], t: -90, L: [188, 166], L2: [56, 166], fo2: 180, A: [140, -40] }] };
  P.Standing_Hip_Circles = { keys: [
    { hip: [150, 74], t: -90, L: [150, 166], L2a: [-15, 85], A: [140, 78] },
    { hip: [150, 74], t: -90, L: [150, 166], L2a: [35, 120], A: [140, 78] }] };
  P.Arm_Circles = { keys: [-90, -45, 0, 45, 90, 135, 180, 225, 270].map(a => stand({ A: undefined, Aa: [a, a] })) };
  P.Inchworm = { keys: [
    { hip: [128, 74], t: 75, L: [130, 166], A: [150, 166] },
    rig([40, 152], 10, { A: [180, 166] })] };
  P.Seated_Floor_Hamstring_Stretch = { keys: [
    { hip: [110, 163], t: -88, L: [204, 163], fo: -75, A: [150, 166] },
    { hip: [110, 163], t: -25, L: [204, 163], fo: -75, A: [198, 150] }] };
  P.Lying_Glute = { keys: [
    { hip: [150, 163], t: 180, L: [176, 116], L2: [190, 164], A: [172, 128] },
    { hip: [150, 163], t: 180, L: [170, 98], L2: [168, 102], A: [158, 114] }] };
  P.Intermediate_Groin_Stretch = { keys: [
    { hip: [150, 155], t: -90, L: [150, 166], L2: [150, 166], Lb2: 1, A: [150, 166] },
    { hip: [150, 160], t: -76, L: [150, 166], L2: [150, 166], Lb2: 1, A: [150, 166] }] };
  P.Quad_Stretch = { keys: [
    { hip: [150, 74], t: -90, L: [122, 102], L2: [150, 166], A: [126, 92], A2: [196, 30] },
    { hip: [152, 74], t: -90, L: [134, 80], L2: [152, 166], A: [138, 80], A2: [196, 30] }] };
  P.Standing_Gastrocnemius_Calf_Stretch = { props: [["wall", 242, -30]], keys: [
    { hip: [146, 88], t: -65, L: [178, 166], L2: [96, 166], A: [236, 48], A2: [236, 48] },
    { hip: [152, 90], t: -58, L: [182, 166], L2: [96, 166], A: [236, 48], A2: [236, 48] }] };
  P.Chest_And_Front_Of_Shoulder_Stretch = { keys: [
    stand({ A: [140, 86] }), stand({ t: -97, hd: -5, A: [106, 46] })] };
  P.Triceps_Stretch = { v: [0, -50, 300, 250], keys: [
    stand({ Aa: [-95, 100], A2: [146, -10] }), stand({ Aa: [-80, 118], A2: [157, -6] })] };
  P.Upper_Back_Stretch = { keys: [
    stand({ A: [216, 24] }), stand({ t: -92, sp: 22, hd: 22, A: [228, 38] })] };
  P.Knee_Across_The_Body = { keys: [
    { hip: [150, 163], t: 180, L: [190, 164], L2: [244, 163], A: [62, 165] },
    { hip: [150, 163], t: 180, L: [165, 125], L2: [244, 163], A: [62, 165] }] };
  P.Side_Neck_Stretch = { keys: [
    { hip: [150, 74], t: -90, L: [160, 166], L2: [140, 166], A: [166, 90], A2: [134, 90] },
    { hip: [150, 74], t: -90, hd: 30, L: [160, 166], L2: [140, 166], A: [166, -8], A2: [134, 90] }] };
  delete P.Incline_Push_Up; delete P.Handstand_Push_Ups;
  window.POSES = P;
})();
