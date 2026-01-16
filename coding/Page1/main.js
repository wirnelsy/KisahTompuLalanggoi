import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {
    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/tompuLalanggoi.mind',
        });
    };

    const addLighting = (scene) => {
        const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1);
        scene.add(light);
    };

    const loadAndConfigureModel = async () => {
        const gltf = await loadGLTF('../../assets/models/scene1.glb');
        // Start at scale 0 for the "pop-in" animation effect in the render loop
        gltf.scene.scale.set(0, 0, 0); 
        gltf.scene.position.set(0, -0.4, 0);
        return gltf;
    };

    const addSounds = (camera, anchor, narrationPath, envPath, eatPath) => {
        const listener = new THREE.AudioListener();
        camera.add(listener);
        const audioLoader = new THREE.AudioLoader();

        const narrationSound = new THREE.Audio(listener);
        audioLoader.load(narrationPath, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });

        const envSound = new THREE.Audio(listener);
        audioLoader.load(envPath, (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });

        const eatSound = new THREE.Audio(listener);
        audioLoader.load(eatPath, (buffer) => {
            eatSound.setBuffer(buffer);
            eatSound.setVolume(1.0);
        });

        anchor.onTargetFound = () => {
            if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
            if (envSound.buffer && !envSound.isPlaying) envSound.play();
        };

        anchor.onTargetLost = () => {
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause(); 
            if (eatSound.isPlaying) eatSound.pause();
        };

        return { narrationSound, eatSound }; 
    };

    const addModelToAnchor = (mindarThree, model) => {
        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(model.scene);
        return anchor;
    };

    const setupRotationInteraction = (model) => {
        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };

        const onMove = (deltaX, deltaY) => {
            model.scene.rotation.y += deltaX * 0.01;
            model.scene.rotation.x += deltaY * 0.01;
        };

        window.addEventListener('touchstart', (e) => {
            isDragging = true;
            previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        });

        window.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const deltaX = e.touches[0].clientX - previousMousePosition.x;
            const deltaY = e.touches[0].clientY - previousMousePosition.y;
            onMove(deltaX, deltaY);
            previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        });

        window.addEventListener('touchend', () => { isDragging = false; });

        window.addEventListener('mousedown', (e) => {
            isDragging = true;
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const deltaX = e.clientX - previousMousePosition.x;
            const deltaY = e.clientY - previousMousePosition.y;
            onMove(deltaX, deltaY);
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mouseup', () => { isDragging = false; });
    };

    const setupUserInteraction = (camera, model, sounds) => {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();

        window.addEventListener('click', (event) => {
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(model.scene.children, true);

            if (intersects.length > 0) {
                if (sounds.eatSound.buffer) {
                    if (sounds.eatSound.isPlaying) {
                        sounds.eatSound.stop();
                    } else {
                        sounds.eatSound.play();
                    }
                }
                // Interaction Feedback (Jiggle)
                model.scene.scale.set(0.12, 0.12, 0.12);
                setTimeout(() => {
                    model.scene.scale.set(0.1, 0.1, 0.1);
                }, 200);
            }
        });
    };

    const startAnimation = (gltf) => {
        const mixer = new THREE.AnimationMixer(gltf.scene);
        if (gltf.animations.length > 0) {
            const action = mixer.clipAction(gltf.animations[0]);
            action.play();
        }
        return mixer;
    };

    const startRenderingLoop = (renderer, scene, camera, mixer, gltf) => {
        const clock = new THREE.Clock();
        const targetScale = 0.1;

        renderer.setAnimationLoop(() => {
            const delta = clock.getDelta();
            // Smoothly scale up the model when first detected
            if (gltf.scene.scale.x < targetScale) {
                const step = 0.5 * delta;
                gltf.scene.scale.x += step;
                gltf.scene.scale.y += step;
                gltf.scene.scale.z += step;
            }
            mixer.update(delta);
            renderer.render(scene, camera);
        });
    };

    const start = async () => {
        const mindarThree = initializeMindAR();
        const { renderer, scene, camera } = mindarThree;

        // Detect Language
        const urlParams = new URLSearchParams(window.location.search);
        const selectedLang = urlParams.get('lang') || localStorage.getItem('selectedLang') || 'en';
        
        console.log("Scene 1 Language:", selectedLang);

        addLighting(scene);
        const gltf = await loadAndConfigureModel();
        const anchor = addModelToAnchor(mindarThree, gltf);

        // Language File Logic
        let narrationFile = 'en_scene_1.mp3'; 
        if (selectedLang === 'ms') narrationFile = 'bm_scene_1.mp3';
        if (selectedLang === 'dus') narrationFile = 'dus_scene_1.mp3';

        const narrationPath = `../../assets/sounds/TranslationAR/${narrationFile}`;
        const envPath = '../../assets/sounds/Scene1sound/crickets.mp3';
        const eatPath = '../../assets/sounds/Scene1sound/eating.mp3';
        
        const sounds = addSounds(camera, anchor, narrationPath, envPath, eatPath);

        setupUserInteraction(camera, gltf, sounds);
        setupRotationInteraction(gltf); 

        const mixer = startAnimation(gltf);

        // Chrome Audio Resume
        window.addEventListener('click', () => {
            const context = THREE.AudioContext.getContext();
            if (context.state === 'suspended') context.resume();
        }, { once: true });

        await mindarThree.start();
        startRenderingLoop(renderer, scene, camera, mixer, gltf);
    };

    start();
});