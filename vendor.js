import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
Object.assign(window,{DRACOLoader,THREE,GLTFLoader,RGBELoader,UnrealBloomPass});
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';
window.MeshoptSimplifier=MeshoptSimplifier;
