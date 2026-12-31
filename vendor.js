import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
Object.assign(window,{DRACOLoader,THREE,GLTFLoader,RGBELoader,UnrealBloomPass});
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';
window.MeshoptSimplifier=MeshoptSimplifier;

import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
Object.assign(window,{EffectComposer,RenderPass,SSAOPass,ShaderPass,BokehPass,Reflector,RoundedBoxGeometry,mergeGeometries});
