import * as THREE from 'three';

/**
 * Exact rest-pose world quaternions for the canonical Shotokan V4 armature
 * (karateka_techniques_v4.glb / karateka_lowpoly.glb / /anims/*.json).
 */
export const V4_REST_WORLD_QUATS = {
  Root: [0, 0, 0, 1],
  Hips: [0, 0, 0, 1],
  Spine: [0, 0, 0, 1],
  Spine1: [0, 0, 0, 1],
  Chest: [0, 0, 0, 1],
  Neck: [0, 0, 0, 1],
  Head: [0, 0, 0, 1],
  'Shoulder.L': [-0.516362, -0.4830841, -0.4830841, 0.516362],
  'UpperArm.L': [-0.5, -0.5, -0.5, 0.4999999],
  'LowerArm.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Hand.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Thumb1.L': [-0.4922285, -0.6136654, -0.6136653, 0.0673852],
  'Thumb2.L': [-0.4943099, -0.6102862, -0.6102862, 0.1037265],
  'Thumb3.L': [-0.4745929, -0.6126819, -0.6126819, 0.1549304],
  'Index1.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Index2.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Index3.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Middle1.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Middle2.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Middle3.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Ring1.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Ring2.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Ring3.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Pinky1.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Pinky2.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Pinky3.L': [-0.5, -0.5, -0.5, 0.4999999],
  'Shoulder.R': [-0.516362, 0.4830841, 0.4830841, 0.516362],
  'UpperArm.R': [-0.5, 0.5, 0.5, 0.4999999],
  'LowerArm.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Hand.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Thumb1.R': [-0.4922285, 0.6136654, 0.6136653, 0.0673852],
  'Thumb2.R': [-0.4943099, 0.6102862, 0.6102862, 0.1037265],
  'Thumb3.R': [-0.4745929, 0.6126819, 0.6126819, 0.1549304],
  'Index1.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Index2.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Index3.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Middle1.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Middle2.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Middle3.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Ring1.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Ring2.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Ring3.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Pinky1.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Pinky2.R': [-0.5, 0.5, 0.5, 0.4999999],
  'Pinky3.R': [-0.5, 0.5, 0.5, 0.4999999],
  'UpperLeg.L': [1, 0, 0, 0],
  'LowerLeg.L': [1, 0, 0, 0],
  'Foot.L': [0.8944272, 0, 0, 0.4472136],
  'Toe.L': [0.76302, 0, 0, 0.6463749],
  'UpperLeg.R': [1, 0, 0, 0],
  'LowerLeg.R': [1, 0, 0, 0],
  'Foot.R': [0.8944272, 0, 0, 0.4472136],
  'Toe.R': [0.76302, 0, 0, 0.6463749],
};

/**
 * Exact rest-pose world quaternions for the new mannequin armature
 * (karateka_mannequin_rigged.glb).
 */
export const MANNEQUIN_REST_WORLD_QUATS = {
  Hips: [0.0076916, 0, 0, 0.9999704],
  Spine: [0.0157836, 0, 0, 0.9998754],
  Chest: [-0.0115362, 0, 0, 0.9999335],
  Neck: [0, 0, 0, 1],
  Head: [0.005128, 0, 0, 0.9999869],
  'Clavicle.L': [-0.5372098, -0.4597887, -0.5372097, 0.4597887],
  'UpperArm.L': [-0.5034361, -0.4965401, -0.49654, 0.5034362],
  'LowerArm.L': [-0.4960634, -0.5039059, -0.5039058, 0.4960635],
  'Hand.L': [-0.5079389, -0.4913065, -0.5193517, 0.4805099],
  'Thumb1.L': [-0.2951083, -0.5881857, -0.712454, 0.2436347],
  'Thumb2.L': [-0.3094532, -0.5856675, -0.7034599, 0.2576362],
  'Thumb3.L': [-0.3088734, -0.5906094, -0.698224, 0.261268],
  'Index1.L': [-0.5, -0.5, -0.5, 0.5],
  'Index2.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Index3.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Middle1.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Middle2.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Middle3.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Ring1.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Ring2.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Ring3.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Pinky1.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Pinky2.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Pinky3.L': [-0.5, -0.5, -0.4999999, 0.5],
  'Clavicle.R': [-0.5372098, 0.4597887, 0.5372097, 0.4597887],
  'UpperArm.R': [-0.5034361, 0.4965401, 0.49654, 0.5034362],
  'LowerArm.R': [-0.4960634, 0.5039059, 0.5039058, 0.4960635],
  'Hand.R': [-0.5079389, 0.4913065, 0.5193517, 0.4805099],
  'Thumb1.R': [-0.2951083, 0.5881857, 0.712454, 0.2436347],
  'Thumb2.R': [-0.3094532, 0.5856675, 0.7034599, 0.2576362],
  'Thumb3.R': [-0.3088734, 0.5906094, 0.698224, 0.261268],
  'Index1.R': [-0.5, 0.5, 0.5, 0.5],
  'Index2.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Index3.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Middle1.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Middle2.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Middle3.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Ring1.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Ring2.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Ring3.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Pinky1.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Pinky2.R': [-0.5, 0.5, 0.4999999, 0.5],
  'Pinky3.R': [-0.5, 0.5, 0.4999999, 0.5],
  'UpperLeg.L': [0.0001299, -0.0048691, -0.9996289, 0.0268],
  'LowerLeg.L': [-0.0000005, 0.0049381, -0.9999878, 0],
  'Foot.L': [-0.0000005, -0.5431921, -0.8396084, 0.0000003],
  'Toe.L': [-0.0000005, -0.6831841, -0.7302462, 0.0000004],
  'UpperLeg.R': [0.0001299, 0.0048691, 0.9996289, 0.0268],
  'LowerLeg.R': [-0.0000006, -0.0049381, 0.9999878, 0],
  'Foot.R': [-0.0000004, 0.5431921, 0.8396084, 0.0000004],
  'Toe.R': [-0.0000004, 0.6831841, 0.7302462, 0.0000005],
};

const MANNEQUIN_PARENT = {
  Hips: null,
  Spine: 'Hips',
  Chest: 'Spine',
  Neck: 'Chest',
  Head: 'Neck',
  'Clavicle.L': 'Chest',
  'UpperArm.L': 'Clavicle.L',
  'LowerArm.L': 'UpperArm.L',
  'Hand.L': 'LowerArm.L',
  'Thumb1.L': 'Hand.L',
  'Thumb2.L': 'Thumb1.L',
  'Thumb3.L': 'Thumb2.L',
  'Index1.L': 'Hand.L',
  'Index2.L': 'Index1.L',
  'Index3.L': 'Index2.L',
  'Middle1.L': 'Hand.L',
  'Middle2.L': 'Middle1.L',
  'Middle3.L': 'Middle2.L',
  'Ring1.L': 'Hand.L',
  'Ring2.L': 'Ring1.L',
  'Ring3.L': 'Ring2.L',
  'Pinky1.L': 'Hand.L',
  'Pinky2.L': 'Pinky1.L',
  'Pinky3.L': 'Pinky2.L',
  'Clavicle.R': 'Chest',
  'UpperArm.R': 'Clavicle.R',
  'LowerArm.R': 'UpperArm.R',
  'Hand.R': 'LowerArm.R',
  'Thumb1.R': 'Hand.R',
  'Thumb2.R': 'Thumb1.R',
  'Thumb3.R': 'Thumb2.R',
  'Index1.R': 'Hand.R',
  'Index2.R': 'Index1.R',
  'Index3.R': 'Index2.R',
  'Middle1.R': 'Hand.R',
  'Middle2.R': 'Middle1.R',
  'Middle3.R': 'Middle2.R',
  'Ring1.R': 'Hand.R',
  'Ring2.R': 'Ring1.R',
  'Ring3.R': 'Ring2.R',
  'Pinky1.R': 'Hand.R',
  'Pinky2.R': 'Pinky1.R',
  'Pinky3.R': 'Pinky2.R',
  'UpperLeg.L': 'Hips',
  'LowerLeg.L': 'UpperLeg.L',
  'Foot.L': 'LowerLeg.L',
  'Toe.L': 'Foot.L',
  'UpperLeg.R': 'Hips',
  'LowerLeg.R': 'UpperLeg.R',
  'Foot.R': 'LowerLeg.R',
  'Toe.R': 'Foot.R',
};

const SOURCE_BONE_ALIASES = {
  Hips: 'Hips',
  mixamorigHips: 'Hips',
  Spine: 'Spine',
  mixamorigSpine: 'Spine',
  Spine1: 'Spine1',
  mixamorigSpine1: 'Spine1',
  Chest: 'Chest',
  mixamorigSpine2: 'Chest',
  Neck: 'Neck',
  mixamorigNeck: 'Neck',
  Head: 'Head',
  mixamorigHead: 'Head',
  'Shoulder.L': 'Shoulder.L',
  ShoulderL: 'Shoulder.L',
  'Clavicle.L': 'Shoulder.L',
  ClavicleL: 'Shoulder.L',
  mixamorigLeftShoulder: 'Shoulder.L',
  'UpperArm.L': 'UpperArm.L',
  UpperArmL: 'UpperArm.L',
  mixamorigLeftArm: 'UpperArm.L',
  'LowerArm.L': 'LowerArm.L',
  LowerArmL: 'LowerArm.L',
  mixamorigLeftForeArm: 'LowerArm.L',
  'Hand.L': 'Hand.L',
  HandL: 'Hand.L',
  mixamorigLeftHand: 'Hand.L',
  'Shoulder.R': 'Shoulder.R',
  ShoulderR: 'Shoulder.R',
  'Clavicle.R': 'Shoulder.R',
  ClavicleR: 'Shoulder.R',
  mixamorigRightShoulder: 'Shoulder.R',
  'UpperArm.R': 'UpperArm.R',
  UpperArmR: 'UpperArm.R',
  mixamorigRightArm: 'UpperArm.R',
  'LowerArm.R': 'LowerArm.R',
  LowerArmR: 'LowerArm.R',
  mixamorigRightForeArm: 'LowerArm.R',
  'Hand.R': 'Hand.R',
  HandR: 'Hand.R',
  mixamorigRightHand: 'Hand.R',
  'UpperLeg.L': 'UpperLeg.L',
  UpperLegL: 'UpperLeg.L',
  mixamorigLeftUpLeg: 'UpperLeg.L',
  'LowerLeg.L': 'LowerLeg.L',
  LowerLegL: 'LowerLeg.L',
  mixamorigLeftLeg: 'LowerLeg.L',
  'Foot.L': 'Foot.L',
  FootL: 'Foot.L',
  mixamorigLeftFoot: 'Foot.L',
  'Toe.L': 'Toe.L',
  ToeL: 'Toe.L',
  mixamorigLeftToeBase: 'Toe.L',
  'UpperLeg.R': 'UpperLeg.R',
  UpperLegR: 'UpperLeg.R',
  mixamorigRightUpLeg: 'UpperLeg.R',
  'LowerLeg.R': 'LowerLeg.R',
  LowerLegR: 'LowerLeg.R',
  mixamorigRightLeg: 'LowerLeg.R',
  'Foot.R': 'Foot.R',
  FootR: 'Foot.R',
  mixamorigRightFoot: 'Foot.R',
  'Toe.R': 'Toe.R',
  ToeR: 'Toe.R',
  mixamorigRightToeBase: 'Toe.R',
};

function normalizeV4BoneName(rawName) {
  if (!rawName) return null;
  if (V4_REST_WORLD_QUATS[rawName]) return rawName;
  if (SOURCE_BONE_ALIASES[rawName]) return SOURCE_BONE_ALIASES[rawName];
  // Handle dot-less finger names like Index1L -> Index1.L
  if (/^(Thumb|Index|Middle|Ring|Pinky)[123][LR]$/.test(rawName)) {
    const dotted = rawName.slice(0, -1) + '.' + rawName.slice(-1);
    if (V4_REST_WORLD_QUATS[dotted]) return dotted;
  }
  return null;
}

function v4ToMannequinBone(v4Name) {
  if (v4Name === 'Shoulder.L') return 'Clavicle.L';
  if (v4Name === 'Shoulder.R') return 'Clavicle.R';
  if (MANNEQUIN_REST_WORLD_QUATS[v4Name]) return v4Name;
  return null;
}

function quatFromArr(arr) {
  return new THREE.Quaternion(arr[0], arr[1], arr[2], arr[3]).normalize();
}

// Precompute L_B = inv(R_T(P)) * R_S(P) and R_B = inv(R_S(B)) * R_T(B)
// so q_T = L_B * q_S * R_B
const RETARGET_BASIS = {};
for (const targetBone of Object.keys(MANNEQUIN_REST_WORLD_QUATS)) {
  const sourceBone =
    targetBone === 'Clavicle.L'
      ? 'Shoulder.L'
      : targetBone === 'Clavicle.R'
      ? 'Shoulder.R'
      : targetBone;
  const targetParent = MANNEQUIN_PARENT[targetBone];
  // Note: for Chest in Mannequin, its parent is Spine (we compose Spine1 * Chest from V4)
  const sourceParent =
    targetBone === 'Chest'
      ? 'Spine'
      : targetParent === 'Clavicle.L'
      ? 'Shoulder.L'
      : targetParent === 'Clavicle.R'
      ? 'Shoulder.R'
      : targetParent;

  const rTP = targetParent ? quatFromArr(MANNEQUIN_REST_WORLD_QUATS[targetParent]) : new THREE.Quaternion();
  const rSP = sourceParent ? quatFromArr(V4_REST_WORLD_QUATS[sourceParent]) : new THREE.Quaternion();
  const rTB = quatFromArr(MANNEQUIN_REST_WORLD_QUATS[targetBone]);
  const rSB = quatFromArr(V4_REST_WORLD_QUATS[sourceBone]);

  const left = rTP.clone().invert().multiply(rSP).normalize();
  const right = rSB.clone().invert().multiply(rTB).normalize();
  RETARGET_BASIS[targetBone] = { left, right };
}

function sampleQuatTrackAt(track, t, outQuat) {
  const times = track.times;
  const values = track.values;
  const n = times.length;
  if (n === 0) return outQuat.set(0, 0, 0, 1);
  if (n === 1 || t <= times[0]) {
    return outQuat.set(values[0], values[1], values[2], values[3]).normalize();
  }
  if (t >= times[n - 1]) {
    const idx = (n - 1) * 4;
    return outQuat.set(values[idx], values[idx + 1], values[idx + 2], values[idx + 3]).normalize();
  }
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const dt = times[hi] - times[lo];
  const alpha = dt > 1e-6 ? (t - times[lo]) / dt : 0;
  const i0 = lo * 4;
  const i1 = hi * 4;
  const q0 = new THREE.Quaternion(values[i0], values[i0 + 1], values[i0 + 2], values[i0 + 3]).normalize();
  const q1 = new THREE.Quaternion(values[i1], values[i1 + 1], values[i1 + 2], values[i1 + 3]).normalize();
  return outQuat.copy(q0).slerp(q1, alpha).normalize();
}

function retargetQuatArray(times, values, leftQ, rightQ) {
  const count = times.length;
  const out = new Float32Array(count * 4);
  const q = new THREE.Quaternion();
  let prevX = 0;
  let prevY = 0;
  let prevZ = 0;
  let prevW = 1;
  for (let i = 0; i < count; i++) {
    const off = i * 4;
    q.set(values[off], values[off + 1], values[off + 2], values[off + 3]).normalize();
    q.premultiply(leftQ).multiply(rightQ).normalize();
    // Ensure shortest-path continuity across consecutive keyframes
    if (i > 0 && q.x * prevX + q.y * prevY + q.z * prevZ + q.w * prevW < 0) {
      q.x = -q.x;
      q.y = -q.y;
      q.z = -q.z;
      q.w = -q.w;
    }
    out[off] = q.x;
    out[off + 1] = q.y;
    out[off + 2] = q.z;
    out[off + 3] = q.w;
    prevX = q.x;
    prevY = q.y;
    prevZ = q.z;
    prevW = q.w;
  }
  return out;
}

const retargetCache = new WeakMap();

/**
 * Retargets any AnimationClip authored for the V4 Shotokan skeleton
 * onto the new Mannequin skeleton (karateka_mannequin_rigged.glb).
 * Safe to call repeatedly (uses WeakMap cache + userData flag).
 */
export function retargetClipToMannequin(clip) {
  if (!clip || !clip.tracks) return clip;
  if (clip.userData?.retargetedToMannequin) return clip;
  if (retargetCache.has(clip)) return retargetCache.get(clip);

  // First pass: collect canonical tracks (prioritizing exact Blender bone names over mixamorig aliases)
  const quatTracksByV4 = new Map();
  let hipsPosTrack = null;

  for (const track of clip.tracks) {
    let parsed;
    try {
      parsed = THREE.PropertyBinding.parseTrackName(track.name);
    } catch {
      continue;
    }
    const rawNode = parsed.nodeName ?? '';
    const prop = parsed.propertyName ?? '';
    const v4Name = normalizeV4BoneName(rawNode);
    if (!v4Name) continue;

    const isAlias = rawNode !== v4Name;
    if (prop === 'quaternion') {
      if (!quatTracksByV4.has(v4Name) || !isAlias) {
        quatTracksByV4.set(v4Name, track);
      }
    } else if (prop === 'position' && v4Name === 'Hips') {
      if (!hipsPosTrack || !isAlias) {
        hipsPosTrack = track;
      }
    }
  }

  const outTracks = [];

  // Hips position: adjust rest Z offset from V4 (0) to Mannequin (-0.004)
  if (hipsPosTrack) {
    const vals = new Float32Array(hipsPosTrack.values.length);
    for (let i = 0; i < vals.length; i += 3) {
      vals[i] = hipsPosTrack.values[i];
      vals[i + 1] = hipsPosTrack.values[i + 1];
      vals[i + 2] = hipsPosTrack.values[i + 2] - 0.004;
    }
    outTracks.push(new THREE.VectorKeyframeTrack('Hips.position', hipsPosTrack.times.slice(), vals));
  }

  // Spine1 + Chest folding -> Chest
  const spine1Track = quatTracksByV4.get('Spine1');
  const chestTrack = quatTracksByV4.get('Chest');
  if (spine1Track || chestTrack) {
    const basis = RETARGET_BASIS.Chest;
    if (spine1Track && chestTrack) {
      // Merge unique sorted timestamps
      const timeSet = new Set();
      for (let i = 0; i < spine1Track.times.length; i++) timeSet.add(spine1Track.times[i]);
      for (let i = 0; i < chestTrack.times.length; i++) timeSet.add(chestTrack.times[i]);
      const times = new Float32Array(Array.from(timeSet).sort((a, b) => a - b));
      const rawVals = new Float32Array(times.length * 4);
      const qS1 = new THREE.Quaternion();
      const qCh = new THREE.Quaternion();
      for (let i = 0; i < times.length; i++) {
        const t = times[i];
        sampleQuatTrackAt(spine1Track, t, qS1);
        sampleQuatTrackAt(chestTrack, t, qCh);
        qS1.multiply(qCh).normalize();
        rawVals[i * 4] = qS1.x;
        rawVals[i * 4 + 1] = qS1.y;
        rawVals[i * 4 + 2] = qS1.z;
        rawVals[i * 4 + 3] = qS1.w;
      }
      const retargeted = retargetQuatArray(times, rawVals, basis.left, basis.right);
      outTracks.push(new THREE.QuaternionKeyframeTrack('Chest.quaternion', times, retargeted));
    } else {
      const srcTrack = chestTrack || spine1Track;
      const retargeted = retargetQuatArray(srcTrack.times, srcTrack.values, basis.left, basis.right);
      outTracks.push(new THREE.QuaternionKeyframeTrack('Chest.quaternion', srcTrack.times.slice(), retargeted));
    }
  }

  // Remaining quaternion tracks
  for (const [v4Name, track] of quatTracksByV4.entries()) {
    if (v4Name === 'Spine1' || v4Name === 'Chest') continue;
    const targetName = v4ToMannequinBone(v4Name);
    if (!targetName) continue;
    const basis = RETARGET_BASIS[targetName];
    if (!basis) continue;
    const retargeted = retargetQuatArray(track.times, track.values, basis.left, basis.right);
    const sceneNodeName = THREE.PropertyBinding.sanitizeNodeName(targetName);
    outTracks.push(new THREE.QuaternionKeyframeTrack(`${sceneNodeName}.quaternion`, track.times.slice(), retargeted));
  }

  const outClip = new THREE.AnimationClip(clip.name, clip.duration, outTracks);
  outClip.userData = { ...(clip.userData || {}), retargetedToMannequin: true };
  retargetCache.set(clip, outClip);
  return outClip;
}
