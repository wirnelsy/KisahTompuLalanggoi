import { loadGLTF } from "../../libs/loader.js";
const THREE = window.MINDAR.IMAGE.THREE;

document.addEventListener('DOMContentLoaded', () => {

    // --- SHARED INITIALIZATION ---
    const initializeMindAR = () => {
        return new window.MINDAR.IMAGE.MindARThree({
            container: document.body,
            imageTargetSrc: '../../assets/targets/tompuLalanggoi.mind', 
            filterMinCF: 0.0001, 
            filterBeta: 0.001,    
            missTolerance: 10,
            warmupTolerance: 10,
        });
    };

    const mindarThree = initializeMindAR();
    const { renderer, scene, camera } = mindarThree;

    // Shared Audio Listener
    const listener = new THREE.AudioListener();
    camera.add(listener);

    // Shared Renderer Settings
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0; 

    // Shared Language Detection
    const urlParams = new URLSearchParams(window.location.search);
    const selectedLang = urlParams.get('lang') || localStorage.getItem('selectedLang') || 'en';

    // =================================================================
    // GLOBAL UI
    // =================================================================
    const createGlobalUI = () => {
        const uiDiv = document.createElement('div');
        Object.assign(uiDiv.style, {
            position: 'absolute', top: '10px', right: '10px', zIndex: '2000', display: 'flex', gap: '10px'
        });

        const pauseBtn = document.createElement('button');
        pauseBtn.innerText = '⏸ Pause';
        Object.assign(pauseBtn.style, {
            padding: '8px 16px', backgroundColor: 'rgba(0, 0, 0, 0.6)', color: 'white',
            border: '1px solid white', borderRadius: '20px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold'
        });

        let isPaused = false;
        pauseBtn.onclick = () => {
            const video = mindarThree.video;
            if (isPaused) {
                video.play();
                pauseBtn.innerText = '⏸ Pause';
                pauseBtn.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
                isPaused = false;
            } else {
                video.pause();
                pauseBtn.innerText = '▶ Resume';
                pauseBtn.style.backgroundColor = 'rgba(76, 175, 80, 0.8)';
                isPaused = true;
            }
        };

        const exitBtn = document.createElement('button');
        exitBtn.innerText = '✖ Exit';
        Object.assign(exitBtn.style, {
            padding: '8px 16px', backgroundColor: 'rgba(244, 67, 54, 0.8)', color: 'white',
            border: 'none', borderRadius: '20px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold'
        });

        exitBtn.onclick = () => {
            if (confirm("Exit AR?")) {
                mindarThree.stop();
                window.location.href = '../../index.html'; 
            }
        };

        uiDiv.appendChild(pauseBtn);
        uiDiv.appendChild(exitBtn);
        document.body.appendChild(uiDiv);
    };

    // =================================================================
    // SHARED INTERACTION HELPER
    // =================================================================
    const setupStandardInteraction = (modelScene, getIsTargetFound) => {
        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };
        let initialPinchDistance = null;
        let initialScale = null;

        window.addEventListener('mousedown', (e) => { 
            if(e.target.tagName === 'BUTTON') return;
            if (!getIsTargetFound()) return; 
            isDragging = true; 
            previousMousePosition = { x: e.clientX, y: e.clientY }; 
        });
        window.addEventListener('mousemove', (e) => {
            if (isDragging && getIsTargetFound()) {
                const deltaX = e.clientX - previousMousePosition.x;
                modelScene.rotation.y += deltaX * 0.01; 
                previousMousePosition = { x: e.clientX, y: e.clientY };
            }
        });
        window.addEventListener('mouseup', () => { isDragging = false; });
        window.addEventListener('wheel', (e) => {
            if (!getIsTargetFound()) return;
            const scaleChange = e.deltaY * -0.001;
            const newScale = Math.max(0.01, Math.min(2.0, modelScene.scale.x + scaleChange));
            modelScene.scale.set(newScale, newScale, newScale);
        });

        window.addEventListener('touchstart', (e) => {
            if(e.target.tagName === 'BUTTON') return;
            if (!getIsTargetFound()) return;
            if (e.touches.length === 1) {
                isDragging = true;
                previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            } else if (e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                initialPinchDistance = Math.sqrt(dx * dx + dy * dy);
                initialScale = modelScene.scale.x;
            }
        });
        window.addEventListener('touchmove', (e) => {
            if (!getIsTargetFound()) return;
            if (e.touches.length === 1 && isDragging) {
                const deltaX = e.touches[0].clientX - previousMousePosition.x;
                modelScene.rotation.y += deltaX * 0.01;
                previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            } else if (e.touches.length === 2 && initialPinchDistance) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const currentDistance = Math.sqrt(dx * dx + dy * dy);
                const scaleFactor = currentDistance / initialPinchDistance;
                const newScale = Math.max(0.01, Math.min(2.0, initialScale * scaleFactor));
                modelScene.scale.set(newScale, newScale, newScale);
            }
        });
        window.addEventListener('touchend', () => { 
            isDragging = false; 
            initialPinchDistance = null; 
        });
    };


    // =================================================================
    // 1. PAGE 1 LOGIC (Anchor 0)
    // =================================================================
    const setupPage1 = async () => {
        let mixer = null;
        let actions = {}; 
        let isTargetFound = false;

        const lightGroup = new THREE.Group(); 
        const ambientLight = new THREE.AmbientLight(0x222244, 0.3); 
        const moonLight = new THREE.DirectionalLight(0xaabbff, 0.6);
        moonLight.position.set(2, 5, 2);
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.4);
        rimLight.position.set(-5, 2, -5);
        lightGroup.add(ambientLight, moonLight, rimLight);
        scene.add(lightGroup);
        lightGroup.visible = false; 

        const gltf = await loadGLTF('../../assets/models/scene1.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        
        gltf.scene.traverse((node) => {
            if (node.isMesh) {
                node.frustumCulled = false;
                if (node.material.map) node.material.map.anisotropy = 16;
            }
        });

        const anchor = mindarThree.addAnchor(0);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name !== 'shock') action.play();
        });

        let narrationFile = 'en_scene_1.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_1.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_1.mp3';

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const eatingSound = new THREE.Audio(listener);

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/Scene1sound/crickets.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.4);
        });
        audioLoader.load('../../assets/sounds/Scene1sound/eating.mp3', (buffer) => {
            eatingSound.setBuffer(buffer);
            eatingSound.setLoop(true);
            eatingSound.setVolume(0.1);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true; 
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
                if (eatingSound.buffer && !eatingSound.isPlaying) eatingSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false; 
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (eatingSound.isPlaying) eatingSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            if (THREE.AudioContext.getContext().state === 'suspended') THREE.AudioContext.getContext().resume();

            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0 && actions['shock']) {
                const shockAction = actions['shock'];
                const kidsAction = actions['kids']; 
                shockAction.reset().setLoop(THREE.LoopOnce).play();
                if (kidsAction) {
                    shockAction.crossFadeFrom(kidsAction, 0.2, true);
                    setTimeout(() => {
                        kidsAction.enabled = true;
                        kidsAction.fadeIn(0.2).play();
                    }, (shockAction.getClip().duration * 1000) - 200);
                }
            }
        });

        return { mixer };
    };


    // =================================================================
    // 2. PAGE 2 LOGIC (Anchor 1)
    // =================================================================
    const setupPage2 = async () => {
        let mixer = null;
        let isTargetFound = false;
        let isPlaying = false;

        const createButton = () => {
            const button = document.createElement("button");
            button.innerText = "▶ Play Interaction";
            Object.assign(button.style, {
                position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
                padding: '12px 24px', fontSize: '16px', fontWeight: 'bold', color: 'white',
                backgroundColor: '#FF5722', border: 'none', borderRadius: '8px', zIndex: '1000', cursor: 'pointer',
                display: 'none'
            });
            document.body.appendChild(button);
            return button;
        };
        const uiButton = createButton();

        const createNightOverlay = () => {
            const overlay = document.createElement("div");
            Object.assign(overlay.style, {
                position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
                backgroundColor: 'rgba(20, 20, 80, 0.35)', 
                pointerEvents: 'none', zIndex: '1', mixBlendMode: 'multiply',
                display: 'none'
            });
            document.body.appendChild(overlay);
            return overlay;
        };
        const overlay = createNightOverlay();

        const lightGroup = new THREE.Group();
        const ambientLight = new THREE.AmbientLight(0x6644ff, 1.2); 
        const moonLight = new THREE.DirectionalLight(0xaaccff, 0.8);
        moonLight.position.set(5, 10, 7);
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
        rimLight.position.set(-5, 5, -5);
        lightGroup.add(ambientLight, moonLight, rimLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene2.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(1);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        const action = mixer.clipAction(gltf.animations[0]);
        action.play();
        action.paused = true; 

        const tensionAudio = new THREE.Audio(listener);
        const narrationSound = new THREE.Audio(listener);
        const audioLoader = new THREE.AudioLoader();

        audioLoader.load('../../assets/sounds/scene2sound/tension.mp3', (buffer) => {
            tensionAudio.setBuffer(buffer);
            tensionAudio.setLoop(true);
            tensionAudio.setVolume(1.0);
            tensionAudio.offset = 15; 
        });

        let narrationFile = 'en_scene_2.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_2.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_2.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.5); 
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            overlay.style.display = 'block';
            uiButton.style.display = 'block';
            if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            overlay.style.display = 'none';
            uiButton.style.display = 'none';
            if (narrationSound.isPlaying) narrationSound.pause();
            if (tensionAudio.isPlaying) tensionAudio.pause();
            action.paused = true;
            uiButton.innerText = "▶ Play Interaction";
            uiButton.style.backgroundColor = "#FF5722";
            isPlaying = false;
        };

        uiButton.addEventListener('click', (e) => {
            e.stopPropagation(); 
            if (THREE.AudioContext.getContext().state === 'suspended') THREE.AudioContext.getContext().resume();

            if (!isPlaying) {
                if (tensionAudio.buffer && !tensionAudio.isPlaying) tensionAudio.play();
                action.paused = false;
                uiButton.innerText = "⏸ Pause Interaction";
                uiButton.style.backgroundColor = "#4CAF50";
                isPlaying = true;
            } else {
                if (tensionAudio.isPlaying) tensionAudio.pause();
                action.paused = true;
                uiButton.innerText = "▶ Play Interaction";
                uiButton.style.backgroundColor = "#FF5722";
                isPlaying = false;
            }
        });

        return { mixer };
    };


    // =================================================================
    // 3. PAGE 3 LOGIC (Assigned to Anchor 2)
    // =================================================================
    const setupPage3 = async () => {
        let mixer = null;
        let isTargetFound = false;
        let shakeTime = 0; 

        const lightGroup = new THREE.Group();
        const sunLight = new THREE.HemisphereLight(0x7d43e2, 2);
        sunLight.position.set(0, 8, 0);
        lightGroup.add(sunLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene3.glb');
        gltf.scene.scale.set(0, 0, 0); 
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(2);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        if (gltf.animations.length > 0) {
            const action = mixer.clipAction(gltf.animations[0]);
            action.play();
        }

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const walkSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_3.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_3.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_3.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/Scene3sound/Midnight.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });
        audioLoader.load('../../assets/sounds/Scene3sound/Break Tree Branch.mp3', (buffer) => {
            walkSound.setBuffer(buffer);
            walkSound.setVolume(1.0);
            walkSound.setLoop(true);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (walkSound.isPlaying) walkSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0) {
                // Play Sound
                if (walkSound.buffer) {
                    if (walkSound.isPlaying) walkSound.stop();
                    walkSound.play();
                }
                // Shake & Darken
                shakeTime = 0.5;
                sunLight.intensity = 0.2; 
                setTimeout(() => { sunLight.intensity = 2; }, 500); 
            }
        });

        return { 
            mixer, 
            gltf,
            updateShake: (delta) => {
                if (shakeTime > 0) {
                    shakeTime -= delta;
                    gltf.scene.rotation.z = Math.sin(Date.now() * 0.05) * 0.1; 
                } else {
                    if(gltf.scene.rotation.z !== 0) gltf.scene.rotation.z = 0;
                }
            }
        };
    };


    // =================================================================
    // 4. PAGE 4 LOGIC (Assigned to Anchor 3)
    // =================================================================
    const setupPage4 = async () => {
        let mixer = null;
        let actions = {}; 
        let currentMainAction = null; 
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const ambientLight = new THREE.AmbientLight(0x443355, 0.7); 
        const sunLight = new THREE.DirectionalLight(0xffaa33, 1.8);
        sunLight.position.set(5, 3, 2); 
        const rimLight = new THREE.DirectionalLight(0xffcc88, 0.6);
        rimLight.position.set(-5, 2, -2);
        lightGroup.add(ambientLight, sunLight, rimLight);
        scene.add(lightGroup);
        lightGroup.visible = false; 

        const gltf = await loadGLTF('../../assets/models/scene4.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        
        const anchor = mindarThree.addAnchor(3);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (!clip.name.toLowerCase().includes('looking')) {
                action.play();
                if (clip.name.toLowerCase().includes('angry')) currentMainAction = action;
            }
        });

        const audioLoader = new THREE.AudioLoader();
        const setupAudio = (path, volume = 1.0, loop = false) => {
            const sound = new THREE.Audio(listener);
            audioLoader.load(path, (buffer) => {
                sound.setBuffer(buffer);
                sound.setVolume(volume);
                sound.setLoop(loop);
            });
            return sound;
        };

        let narrationFile = 'en_scene_4.mp3'; 
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_4.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_4.mp3';

        const narrationSound = setupAudio(`../../assets/sounds/TranslationAR/${narrationFile}`, 2.5);
        const envSound = setupAudio('../../assets/sounds/scene4sound/bg_scene4.mp3', 1.0, true);
        const laughSound = setupAudio('../../assets/sounds/scene4sound/laugh.mp3', 1.2, false);
        const eveningSound = setupAudio('../../assets/sounds/scene4sound/evening.mp3', 0.8, true);

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                [narrationSound, envSound, eveningSound].forEach(s => {
                    if (s.buffer && !s.isPlaying) s.play();
                });
                if (laughSound.buffer && !laughSound.isPlaying) laughSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            [narrationSound, envSound, eveningSound, laughSound].forEach(s => {
                if (s.isPlaying) s.pause();
                if (s === laughSound) s.stop();
            });
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0) {
                const lookingKey = Object.keys(actions).find(n => n.toLowerCase().includes('looking'));
                const lookingAction = actions[lookingKey];
                if (lookingAction) {
                    lookingAction.reset().setLoop(THREE.LoopOnce).play();
                    if (currentMainAction) {
                        lookingAction.crossFadeFrom(currentMainAction, 0.4, true);
                        setTimeout(() => {
                            currentMainAction.enabled = true;
                            currentMainAction.fadeIn(0.4).play();
                        }, (lookingAction.getClip().duration * 1000) - 400);
                    }
                }
            }
        });

        return { mixer };
    };


    // =================================================================
    // 5. PAGE 5 LOGIC (Assigned to Anchor 4)
    // =================================================================
    const setupPage5 = async () => {
        let mixer = null;
        let actions = {}; 
        let mainActions = [];
        let isNight = false;
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const ambientLight = new THREE.AmbientLight(0x443355, 0.7); 
        const sunLight = new THREE.DirectionalLight(0xffaa33, 1.8);
        sunLight.position.set(5, 3, 2); 
        const rimLight = new THREE.DirectionalLight(0xffcc88, 0.6);
        rimLight.position.set(-5, 5, -5);
        lightGroup.add(ambientLight, sunLight, rimLight);
        scene.add(lightGroup);
        lightGroup.visible = false; 

        const toggleEnvironment = () => {
            if (!isNight) {
                ambientLight.color.setHex(0x111133);
                ambientLight.intensity = 0.6;
                sunLight.color.setHex(0x99bbff); 
                sunLight.intensity = 1.5;
                rimLight.color.setHex(0xffffff);
                if (nightSound && nightSound.buffer && !nightSound.isPlaying) nightSound.play();
                isNight = true;
            } else {
                ambientLight.color.setHex(0x443355);
                sunLight.color.setHex(0xffaa33);
                if (nightSound && nightSound.isPlaying) nightSound.pause();
                isNight = false;
            }
        };

        const gltf = await loadGLTF('../../assets/models/scene5.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);
        
        const anchor = mindarThree.addAnchor(4);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name.includes('Armature')) {
                if (!clip.name.toLowerCase().includes('dancing') && !clip.name.toLowerCase().includes('ketawa')) {
                    action.play();
                    mainActions.push(action);
                }
            }
        });

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const nightSound = new THREE.Audio(listener);
        const footstepsSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_5.mp3'; 
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_5.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_5.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(2.5); 
        });
        audioLoader.load('../../assets/sounds/scene5sound/night.mp3', (buffer) => {
            nightSound.setBuffer(buffer);
            nightSound.setLoop(true);
            nightSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/scene5sound/footstep.mp3', (buffer) => {
            footstepsSound.setBuffer(buffer);
            footstepsSound.setLoop(true); 
            footstepsSound.setVolume(0.8);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true; 
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (footstepsSound.buffer && !footstepsSound.isPlaying) footstepsSound.play();
                if (isNight && nightSound.buffer && !nightSound.isPlaying) nightSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (nightSound.isPlaying) nightSound.pause();
            if (footstepsSound.isPlaying) footstepsSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);

            if (intersects.length > 0) {
                const clickedObject = intersects[0].object;

                if (clickedObject.name.toLowerCase().includes('pokok') || clickedObject.name.toLowerCase().includes('tree')) {
                    toggleEnvironment();
                }

                const dancingKey = Object.keys(actions).find(n => n.toLowerCase().includes('dancing'));
                const ketawaKey = Object.keys(actions).find(n => n.toLowerCase().includes('ketawa'));
                
                if (dancingKey && ketawaKey) {
                    const dAct = actions[dancingKey];
                    const kAct = actions[ketawaKey];
                    dAct.reset().setLoop(THREE.LoopOnce).play();
                    kAct.reset().setLoop(THREE.LoopOnce).play();

                    mainActions.forEach(mAct => {
                        dAct.crossFadeFrom(mAct, 0.4, true);
                        kAct.crossFadeFrom(mAct, 0.4, true);
                        setTimeout(() => {
                            mAct.enabled = true;
                            mAct.fadeIn(0.4).play();
                        }, (dAct.getClip().duration * 1000) - 400);
                    });
                }
            }
        });

        return { mixer };
    };

    // =================================================================
    // 6. PAGE 6 LOGIC (Assigned to Anchor 5)
    // =================================================================
    const setupPage6 = async () => {
        let mixer = null;
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const sunLight = new THREE.HemisphereLight(0x7d43e2, 2);
        sunLight.position.set(0, 8, 0);
        lightGroup.add(sunLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene6.glb');
        gltf.scene.scale.set(0, 0, 0); // Pop-in start
        gltf.scene.position.set(0, -0.4, 0);

        // Anchor 5
        const anchor = mindarThree.addAnchor(5);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.play();
        });

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const walkSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_6.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_6.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_6.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/scene6sound/Creepy Wind.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });
        audioLoader.load('../../assets/sounds/scene6sound/Hitting Wood.mp3', (buffer) => {
            walkSound.setBuffer(buffer);
            walkSound.setVolume(1.0);
            walkSound.setLoop(true);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
                if (walkSound.buffer && !walkSound.isPlaying) walkSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (walkSound.isPlaying) walkSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0) {
                if (walkSound.buffer) {
                    if (walkSound.isPlaying) walkSound.stop();
                    else walkSound.play();
                }
                gltf.scene.scale.set(0.12, 0.12, 0.12);
                setTimeout(() => { gltf.scene.scale.set(0.1, 0.1, 0.1); }, 200);
            }
        });

        return { mixer, gltf };
    };

    // =================================================================
    // 7. PAGE 7 LOGIC (Assigned to Anchor 6)
    // =================================================================
    const setupPage7 = async () => {
        let mixer = null;
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const sunLight = new THREE.HemisphereLight(0x7d43e2, 2);
        sunLight.position.set(0, 8, 0);
        lightGroup.add(sunLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene7.glb');
        gltf.scene.scale.set(0, 0, 0); 
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(6);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.play();
        });

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const walkSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_7.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_7.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_7.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/Scene7sound/Suspense.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });
        audioLoader.load('../../assets/sounds/Scene7sound/Boy cry.mp3', (buffer) => {
            walkSound.setBuffer(buffer);
            walkSound.setVolume(1.0);
            walkSound.setLoop(true);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
                if (walkSound.buffer && !walkSound.isPlaying) walkSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (walkSound.isPlaying) walkSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0) {
                if (walkSound.buffer) {
                    if (walkSound.isPlaying) walkSound.stop();
                    else walkSound.play();
                }
                gltf.scene.scale.set(0.12, 0.12, 0.12);
                setTimeout(() => { gltf.scene.scale.set(0.1, 0.1, 0.1); }, 200);
            }
        });

        return { mixer, gltf };
    };
    
    // =================================================================
    // 8. PAGE 8 LOGIC (Assigned to Anchor 7)
    // =================================================================
    const setupPage8 = async () => {
        let mixer = null;
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const sunLight = new THREE.HemisphereLight(0x7d43e2, 2);
        sunLight.position.set(0, 8, 0);
        lightGroup.add(sunLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene8.glb');
        gltf.scene.scale.set(0, 0, 0); 
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(7);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.play();
        });

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const envSound = new THREE.Audio(listener);
        const walkSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_8.mp3';
        if (selectedLang === 'ms') narrationFile = 'bm_scene_8.mp3';
        if (selectedLang === 'dus') narrationFile = 'dus_scene_8.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/Scene8sound/Wind.mp3', (buffer) => {
            envSound.setBuffer(buffer);
            envSound.setLoop(true);
            envSound.setVolume(0.8);
        });
        audioLoader.load('../../assets/sounds/Scene8sound/Running.mp3', (buffer) => {
            walkSound.setBuffer(buffer);
            walkSound.setVolume(1.0);
            walkSound.setLoop(true);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (envSound.buffer && !envSound.isPlaying) envSound.play();
                if (walkSound.buffer && !walkSound.isPlaying) walkSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (envSound.isPlaying) envSound.pause();
            if (walkSound.isPlaying) walkSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);
            if (intersects.length > 0) {
                if (walkSound.buffer) {
                    if (walkSound.isPlaying) walkSound.stop();
                    else walkSound.play();
                }
                gltf.scene.scale.set(0.12, 0.12, 0.12);
                setTimeout(() => { gltf.scene.scale.set(0.1, 0.1, 0.1); }, 200);
            }
        });

        return { mixer, gltf };
    };

    // =================================================================
    // 9. PAGE 9 LOGIC (Assigned to Anchor 8)
    // =================================================================
    const setupPage9 = async () => {
        let mixer = null;
        let actions = {};
        let activeAction = null;
        let interactionStep = 0; // 0=Ready, 1=Running, 2=Fallen
        let isTargetFound = false;
        let houseLight = null;

        const createButton = () => {
            const button = document.createElement("button");
            button.innerText = "▶ Play Scene";
            Object.assign(button.style, {
                position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
                padding: '12px 24px', fontSize: '16px', fontWeight: 'bold', color: 'white',
                backgroundColor: '#FF5722', border: 'none', borderRadius: '8px', zIndex: '1000', cursor: 'pointer',
                display: 'none'
            });
            document.body.appendChild(button);
            return button;
        };
        const uiButton = createButton();

        const createNightOverlay = () => {
            const overlay = document.createElement("div");
            Object.assign(overlay.style, {
                position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
                backgroundColor: 'rgba(20, 20, 80, 0.35)', 
                pointerEvents: 'none', zIndex: '1', mixBlendMode: 'multiply',
                display: 'none'
            });
            document.body.appendChild(overlay);
            return overlay;
        };
        const overlay = createNightOverlay();

        const lightGroup = new THREE.Group();
        const ambientLight = new THREE.AmbientLight(0x4433aa, 0.8);
        const moonLight = new THREE.DirectionalLight(0xaaccff, 0.5);
        moonLight.position.set(5, 10, 7);
        houseLight = new THREE.PointLight(0xffaa33, 10.0, 25);
        houseLight.position.set(-3, 2, 2);
        lightGroup.add(ambientLight, moonLight, houseLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene9.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(8);
        anchor.group.add(gltf.scene);

        // Interaction (Custom logic for Page 9)
        let isDragging = false;
        let previousMousePosition = { x: 0, y: 0 };
        document.addEventListener('mousedown', (e) => {
            if(e.target.tagName === 'BUTTON') return;
            if(!isTargetFound) return;
            isDragging = true;
            previousMousePosition = { x: e.clientX, y: e.clientY };
        });
        document.addEventListener('mousemove', (e) => {
            if (isDragging && isTargetFound) {
                const deltaMove = { x: e.clientX - previousMousePosition.x };
                gltf.scene.rotation.y += deltaMove.x * 0.01;
                previousMousePosition = { x: e.clientX, y: e.clientY };
            }
        });
        document.addEventListener('mouseup', () => { isDragging = false; });
        document.addEventListener('wheel', (e) => {
            if(!isTargetFound) return;
            const scaleAmount = 0.001; 
            const newScale = gltf.scene.scale.x - (e.deltaY * scaleAmount);
            const clampedScale = Math.max(0.01, Math.min(0.5, newScale));
            gltf.scene.scale.set(clampedScale, clampedScale, clampedScale);
        });

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name.toLowerCase()] = action;
        });

        const runAnim = actions['run'] || mixer.clipAction(gltf.animations[0]); 
        const fallAnim = actions['jatuh'] || mixer.clipAction(gltf.animations[1]);

        if (fallAnim) {
            fallAnim.loop = THREE.LoopOnce;
            fallAnim.clampWhenFinished = true;
        }

        const bgMusic = new THREE.Audio(listener);
        const runSfx = new THREE.Audio(listener);
        const fallSfx = new THREE.Audio(listener);
        const narrationSound = new THREE.Audio(listener);
        const audioLoader = new THREE.AudioLoader();

        audioLoader.load('../../assets/sounds/scene9sound/bg_scene9.mp3', (buffer) => {
            bgMusic.setBuffer(buffer);
            bgMusic.setLoop(true);
            bgMusic.setVolume(0.6); 
        });
        audioLoader.load('../../assets/sounds/scene9sound/sigh.mp3', (buffer) => {
            runSfx.setBuffer(buffer);
            runSfx.setLoop(true); 
            runSfx.setVolume(1.0);
        });
        audioLoader.load('../../assets/sounds/scene9sound/efekjatuh.m4a', (buffer) => {
            fallSfx.setBuffer(buffer);
            fallSfx.setLoop(false); 
            fallSfx.setVolume(1.5); 
        });

        let narrationFile = 'en_scene_9.mp3';
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_9.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_9.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(2.5);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            overlay.style.display = 'block';
            uiButton.style.display = 'block';
            if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            overlay.style.display = 'none';
            uiButton.style.display = 'none';

            if (narrationSound.isPlaying) narrationSound.pause();
            if (bgMusic && bgMusic.isPlaying) bgMusic.pause();
            if (runSfx && runSfx.isPlaying) runSfx.pause();
        };

        uiButton.addEventListener('click', (e) => {
            e.stopPropagation(); 
            if (listener.context.state === 'suspended') listener.context.resume();

            if (interactionStep === 0) {
                if (bgMusic && !bgMusic.isPlaying) bgMusic.play();
                if (runSfx && !runSfx.isPlaying) runSfx.play();
                if (runAnim) {
                    runAnim.reset().play();
                    activeAction = runAnim;
                }
                uiButton.innerText = "▶ Fall (Jatuh)";
                uiButton.style.backgroundColor = "#e91e63"; 
                interactionStep = 1;
            } else if (interactionStep === 1) {
                if (runSfx && runSfx.isPlaying) runSfx.stop();
                if (fallSfx) {
                    if (fallSfx.isPlaying) fallSfx.stop();
                    fallSfx.play();
                    setTimeout(() => {
                        if (fallSfx.isPlaying) fallSfx.stop();
                    }, 4000);
                }
                if (fallAnim && activeAction) {
                    fallAnim.reset().play();
                    fallAnim.crossFadeFrom(activeAction, 0.5, true); 
                    activeAction = fallAnim;
                } else if (fallAnim) {
                    fallAnim.play();
                }
                uiButton.innerText = "↺ Reset Scene";
                uiButton.style.backgroundColor = "#2196F3"; 
                interactionStep = 2;
            } else {
                if (bgMusic) bgMusic.stop();
                if (runSfx) runSfx.stop();
                if (fallSfx) fallSfx.stop();
                mixer.stopAllAction();
                uiButton.innerText = "▶ Play Scene";
                uiButton.style.backgroundColor = "#FF5722"; 
                interactionStep = 0;
            }
        });

        return { mixer, houseLight };
    };

    // =================================================================
    // 10. PAGE 10 LOGIC (Assigned to Anchor 9)
    // =================================================================
    const setupPage10 = async () => {
        let mixer = null;
        let actions = {};
        let isTargetFound = false;

        const lightGroup = new THREE.Group();
        const ambientLight = new THREE.AmbientLight(0x222244, 0.3);
        const moonLight = new THREE.DirectionalLight(0xaabbff, 0.6);
        moonLight.position.set(2, 5, 2);
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.4);
        rimLight.position.set(-5, 2, -5);
        lightGroup.add(ambientLight, moonLight, rimLight);
        scene.add(lightGroup);
        lightGroup.visible = false;

        const gltf = await loadGLTF('../../assets/models/scene10.glb');
        gltf.scene.scale.set(0.1, 0.1, 0.1);
        gltf.scene.position.set(0, -0.4, 0);

        const anchor = mindarThree.addAnchor(9);
        anchor.group.add(gltf.scene);

        setupStandardInteraction(gltf.scene, () => isTargetFound);

        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actions[clip.name] = action;
            if (clip.name !== 'shock') {
                action.play();
            }
        });

        const audioLoader = new THREE.AudioLoader();
        const narrationSound = new THREE.Audio(listener);
        const cricketsSound = new THREE.Audio(listener);

        let narrationFile = 'en_scene_10.mp3'; 
        if (selectedLang === 'bm' || selectedLang === 'ms') narrationFile = 'bm_scene_10.mp3';
        else if (selectedLang === 'dus') narrationFile = 'dus_scene_10.mp3';

        audioLoader.load(`../../assets/sounds/TranslationAR/${narrationFile}`, (buffer) => {
            narrationSound.setBuffer(buffer);
            narrationSound.setVolume(2.5);
        });
        audioLoader.load('../../assets/sounds/Scene1sound/crickets.mp3', (buffer) => {
            cricketsSound.setBuffer(buffer);
            cricketsSound.setLoop(true);
            cricketsSound.setVolume(0.5);
        });

        anchor.onTargetFound = () => {
            isTargetFound = true;
            lightGroup.visible = true;
            THREE.AudioContext.getContext().resume().then(() => {
                if (narrationSound.buffer && !narrationSound.isPlaying) narrationSound.play();
                if (cricketsSound.buffer && !cricketsSound.isPlaying) cricketsSound.play();
            });
        };

        anchor.onTargetLost = () => {
            isTargetFound = false;
            lightGroup.visible = false;
            if (narrationSound.isPlaying) narrationSound.pause();
            if (cricketsSound.isPlaying) cricketsSound.pause();
        };

        window.addEventListener('click', (event) => {
            if (!isTargetFound) return;
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            
            const intersects = raycaster.intersectObjects(gltf.scene.children, true);

            if (intersects.length > 0 && actions['shock']) {
                const shockAction = actions['shock'];
                const kidsAction = actions['kids']; 
                shockAction.reset().setLoop(THREE.LoopOnce).play();
                
                if (kidsAction) {
                    shockAction.crossFadeFrom(kidsAction, 0.2, true);
                    setTimeout(() => {
                        kidsAction.enabled = true;
                        kidsAction.fadeIn(0.2).play();
                    }, (shockAction.getClip().duration * 1000) - 200);
                }
            }
        });

        return { mixer };
    };

    // =================================================================
    // MAIN EXECUTION LOOP
    // =================================================================
    const start = async () => {
        
        // Initialize UI
        createGlobalUI();

        // Initialize all pages ordered numerically
        const page1Data = await setupPage1();   // Anchor 0
        const page2Data = await setupPage2();   // Anchor 1
        const page3Data = await setupPage3();   // Anchor 2
        const page4Data = await setupPage4();   // Anchor 3
        const page5Data = await setupPage5();   // Anchor 4
        const page6Data = await setupPage6();   // Anchor 5
        const page7Data = await setupPage7();   // Anchor 6
        const page8Data = await setupPage8();   // Anchor 7
        const page9Data = await setupPage9();   // Anchor 8
        const page10Data = await setupPage10(); // Anchor 9

        await mindarThree.start();

        const clock = new THREE.Clock();
        
        renderer.setAnimationLoop(() => {
            const delta = clock.getDelta();
            
            if (page1Data.mixer) page1Data.mixer.update(delta);
            if (page2Data.mixer) page2Data.mixer.update(delta);
            if (page3Data.mixer) page3Data.mixer.update(delta);
            if (page3Data.updateShake) page3Data.updateShake(delta); 
            if (page4Data.mixer) page4Data.mixer.update(delta);
            if (page5Data.mixer) page5Data.mixer.update(delta);
            if (page6Data.mixer) page6Data.mixer.update(delta);
            if (page7Data.mixer) page7Data.mixer.update(delta);
            if (page8Data.mixer) page8Data.mixer.update(delta);
            if (page9Data.mixer) page9Data.mixer.update(delta);
            if (page10Data.mixer) page10Data.mixer.update(delta);
            
            // Pop-in Scale Logic (Page 3, 6, 7, 8)
            if (page3Data.gltf && page3Data.gltf.scene.scale.x < 0.1) {
                const step = 0.5 * delta;
                page3Data.gltf.scene.scale.addScalar(step);
            }
            if (page6Data.gltf && page6Data.gltf.scene.scale.x < 0.1) {
                const step = 0.5 * delta;
                page6Data.gltf.scene.scale.addScalar(step);
            }
            if (page7Data.gltf && page7Data.gltf.scene.scale.x < 0.1) {
                const step = 0.5 * delta;
                page7Data.gltf.scene.scale.addScalar(step);
            }
            if (page8Data.gltf && page8Data.gltf.scene.scale.x < 0.1) {
                const step = 0.5 * delta;
                page8Data.gltf.scene.scale.addScalar(step);
            }

            // Page 9 Twinkling Light
            if (page9Data.houseLight) {
                page9Data.houseLight.intensity = 8.0 + (Math.random() * 7.0); 
            }
            
            renderer.render(scene, camera);
        });
    };

    start();
});