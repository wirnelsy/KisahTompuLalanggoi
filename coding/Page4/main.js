import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    // Variables for interaction
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let modelScene = null; 
    let mainLight = null;
    let isEvening = false;

    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/scene4tompulalanggoi.mind',
        });
    };

    const addLighting = (scene) => {
        const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1);
        scene.add(light);
        mainLight = light;
    };

    const loadAndConfigureModel = async () => {
        const gltf = await loadGLTF('../../assets/models/scene4.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        modelScene = gltf.scene; 
        return gltf;
    };

    // --- AUDIO SYSTEM (Adapted from Page 1) ---
    const addSounds = (camera, anchor, narrationPath) => {
        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        const narrationSound = new THREE.Audio(listener);
        audioLoader.load(narrationPath, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });

        anchor.onTargetFound = () => {
            if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
        };

        return { narrationSound }; 
    };

    const addModelToAnchor = (mindarThree, model) => {
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(model.scene);
        return anchor;
    };

    const startAnimation = (gltf) => {
        const mixer = new THREE.AnimationMixer(gltf.scene);
        if (gltf.animations.length > 0) {
            const action = mixer.clipAction(gltf.animations[0]);
            action.play();
        }
        return mixer;
    };

    const setupInteraction = () => {
        // Lighting Toggle
        window.addEventListener('click', () => {
            if (mainLight) {
                isEvening = !isEvening;
                mainLight.color.setHex(isEvening ? 0xffaa33 : 0xffffff);
                mainLight.intensity = isEvening ? 0.5 : 1.0;
            }
        });

        // Rotation & Zoom logic (Mouse)
        window.addEventListener('mousedown', () => { isDragging = true; });
        window.addEventListener('mouseup', () => { isDragging = false; });
        window.addEventListener('mousemove', (e) => {
            if (isDragging && modelScene) {
                const deltaX = e.offsetX - previousMousePosition.x;
                modelScene.rotation.y += deltaX * 0.01;
            }
            previousMousePosition = { x: e.offsetX, y: e.offsetY };
        });

        // Zoom logic
        window.addEventListener('wheel', (e) => {
            if (modelScene) {
                const scaleChange = e.deltaY * -0.0005;
                const newScale = Math.max(0.01, Math.min(0.5, modelScene.scale.x + scaleChange));
                modelScene.scale.set(newScale, newScale, newScale);
            }
        });
    };

    const startRenderingLoop = (renderer, scene, camera, mixer) => {
        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
            mixer.update(clock.getDelta());
            renderer.render(scene, camera);
        });
    };

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        // 1. DETECT LANGUAGE
        const urlParams = new URLSearchParams(window.location.search);
        const selectedLang = urlParams.get('lang') || localStorage.getItem('selectedLang') || 'en';

        addLighting(scene);
        const gltf = await loadAndConfigureModel();
        const anchor = addModelToAnchor(mindarThree, gltf);

        // 2. BUILD DYNAMIC PATH FOR SCENE 4
        // Logic: if 'en' -> en_scene_4.mp3, if 'ms' -> bm_scene_4.mp3, etc.
        let narrationFile = 'en_scene_4.mp3'; 
        if (selectedLang === 'ms') narrationFile = 'bm_scene_4.mp3';
        if (selectedLang === 'dus') narrationFile = 'dus_scene_4.mp3';

        const narrationPath = `../../assets/sounds/TranslationAR/${narrationFile}`;
        
        // 3. INITIALIZE SOUNDS
        addSounds(camera, anchor, narrationPath);

        setupInteraction();
        const mixer = startAnimation(gltf);

        // Audio Resume Fix for Browsers
        window.addEventListener('click', () => {
            const context = THREE.AudioContext.getContext();
            if (context.state === 'suspended') context.resume();
        }, { once: true });

        await mindarThree.start();
        startRenderingLoop(renderer, scene, camera, mixer);
    };

    start();
});