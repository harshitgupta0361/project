document.addEventListener('DOMContentLoaded', () => {
    const micBtn = document.getElementById('micBtn');
    const promptText = document.getElementById('promptText');
    const subPrompt = document.getElementById('subPrompt');

    const micSection = document.getElementById('micSection');
    const processingSection = document.getElementById('processingSection');
    const resultSection = document.getElementById('resultSection');

    const qrcodeContainer = document.getElementById('qrcode');
    const deptText = document.getElementById('deptText');
    const deptIcon = document.getElementById('deptIcon');
    const roomText = document.getElementById('roomText');
    const queueNumber = document.getElementById('queueNumber');
    const resetBtn = document.getElementById('resetBtn');

    const liveVideoBtn = document.getElementById('liveVideoBtn');
    const uploadBtn = document.getElementById('uploadBtn');
    const uploadInput = document.getElementById('uploadInput');
    const uploadButtonsGroup = document.getElementById('uploadButtonsGroup');
    const liveVideoSection = document.getElementById('liveVideoSection');
    const liveVideoPreview = document.getElementById('liveVideoPreview');
    const startRecordBtn = document.getElementById('startRecordBtn');
    const stopRecordBtn = document.getElementById('stopRecordBtn');
    const cancelRecordBtn = document.getElementById('cancelRecordBtn');
    const mediaPreviewContainer = document.getElementById('mediaPreviewContainer');
    const mediaReviewSection = document.getElementById('mediaReviewSection');

    let isRecording = false;
    let audioRecorder;
    let audioChunks = [];
    let recognition;
    let transcriptText = "";

    // Initialize Speech Recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US'; // Supports general english/hinglish parsing

        recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    transcriptText += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }
            subPrompt.textContent = transcriptText + interimTranscript || "Listening...";
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error", event.error);
        };
    }

    // Audio Recording via MediaRecorder
    micBtn.addEventListener('click', async () => {
        if (!isRecording) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                audioRecorder = new MediaRecorder(stream);
                audioChunks = [];
                transcriptText = "";

                if (recognition) {
                    try {
                        recognition.start();
                    } catch(e) {
                        console.error("Recognition start error", e);
                    }
                }

                audioRecorder.ondataavailable = e => {
                    if (e.data.size > 0) audioChunks.push(e.data);
                };

                audioRecorder.onstop = () => {
                    if (recognition) {
                        try {
                            recognition.stop();
                        } catch(e) {}
                    }

                    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                    const audioUrl = URL.createObjectURL(audioBlob);

                    const audioEl = document.createElement('audio');
                    audioEl.controls = true;
                    audioEl.src = audioUrl;
                    audioEl.style.width = '100%';

                    addMediaPreview(audioEl, 'Voice Recording (Saved for Review)');
                    
                    if (transcriptText.trim()) {
                        const transcriptEl = document.createElement('div');
                        transcriptEl.style.padding = '0.75rem';
                        transcriptEl.style.background = 'var(--background)';
                        transcriptEl.style.borderRadius = '0.5rem';
                        transcriptEl.style.border = '1px solid var(--border)';
                        transcriptEl.style.fontStyle = 'italic';
                        transcriptEl.textContent = `"${transcriptText}"`;
                        addMediaPreview(transcriptEl, 'Transcription');
                    }

                    stopRecordingAndProcess(transcriptText);

                    stream.getTracks().forEach(track => track.stop());
                };

                audioRecorder.start();
                isRecording = true;
                micBtn.classList.add('listening');
                micBtn.innerHTML = '<i class="fa-solid fa-stop"></i>';
                promptText.textContent = "Listening...";
                subPrompt.textContent = "Speak clearly into your phone";
            } catch (err) {
                console.error("Mic access error:", err);
                alert("Microphone access denied or unavailable.");
            }
        } else {
            if (audioRecorder && audioRecorder.state !== 'inactive') {
                audioRecorder.stop();
            }
            isRecording = false;
            micBtn.classList.remove('listening');
        }
    });

    // Upload Input
    uploadBtn.addEventListener('click', () => uploadInput.click());
    uploadInput.addEventListener('change', handleMediaSelect);

    // Live Video Input
    let videoStream = null;
    let videoRecorder = null;
    let videoChunks = [];

    liveVideoBtn.addEventListener('click', async () => {
        uploadButtonsGroup.style.display = 'none';
        liveVideoSection.style.display = 'flex';

        try {
            videoStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            liveVideoPreview.srcObject = videoStream;
        } catch (err) {
            console.error("Camera access error:", err);
            alert("Camera access denied or unavailable.");
            cancelLiveVideo();
        }
    });

    startRecordBtn.addEventListener('click', () => {
        if (!videoStream) return;
        videoChunks = [];
        videoRecorder = new MediaRecorder(videoStream);

        videoRecorder.ondataavailable = e => {
            if (e.data.size > 0) videoChunks.push(e.data);
        };

        videoRecorder.onstop = () => {
            const videoBlob = new Blob(videoChunks, { type: 'video/webm' });
            const videoUrl = URL.createObjectURL(videoBlob);

            const videoEl = document.createElement('video');
            videoEl.controls = true;
            videoEl.src = videoUrl;
            videoEl.style.width = '100%';
            videoEl.style.borderRadius = '0.5rem';

            addMediaPreview(videoEl, 'Live Video Recording (Saved for Review)');
            stopRecordingAndProcess();
            cancelLiveVideo();
        };

        videoRecorder.start();
        startRecordBtn.style.display = 'none';
        stopRecordBtn.style.display = 'block';
    });

    stopRecordBtn.addEventListener('click', () => {
        if (videoRecorder && videoRecorder.state !== 'inactive') {
            videoRecorder.stop();
        }
    });

    cancelRecordBtn.addEventListener('click', cancelLiveVideo);

    function cancelLiveVideo() {
        if (videoStream) {
            videoStream.getTracks().forEach(track => track.stop());
            videoStream = null;
        }
        liveVideoPreview.srcObject = null;
        liveVideoSection.style.display = 'none';
        uploadButtonsGroup.style.display = 'flex';
        startRecordBtn.style.display = 'block';
        stopRecordBtn.style.display = 'none';
    }

    function handleMediaSelect(e) {
        const file = e.target.files[0];
        if (!file) return;

        const url = URL.createObjectURL(file);
        let previewEl;

        if (file.type.startsWith('video/')) {
            previewEl = document.createElement('video');
            previewEl.controls = true;
            previewEl.src = url;
            previewEl.style.width = '100%';
            previewEl.style.borderRadius = '0.5rem';
        } else if (file.type.startsWith('image/')) {
            previewEl = document.createElement('img');
            previewEl.src = url;
            previewEl.style.width = '100%';
            previewEl.style.borderRadius = '0.5rem';
        }

        if (previewEl) {
            addMediaPreview(previewEl, `File attached: ${file.name || 'Media'} (Saved for Review)`);
        }
        stopRecordingAndProcess();
    }

    function addMediaPreview(element, labelText) {
        if (mediaReviewSection) mediaReviewSection.style.display = 'block';
        const wrapper = document.createElement('div');
        wrapper.style.width = '100%';
        wrapper.style.marginBottom = '1rem';

        const label = document.createElement('div');
        label.textContent = labelText;
        label.style.fontSize = '0.9rem';
        label.style.fontWeight = '600';
        label.style.marginBottom = '0.5rem';
        label.style.color = 'var(--primary)';

        wrapper.appendChild(label);
        wrapper.appendChild(element);
        mediaPreviewContainer.appendChild(wrapper);
    }

    function stopRecordingAndProcess(transcript = "") {
        isRecording = false;
        micBtn.classList.remove('listening');

        // Show processing state
        micSection.classList.add('hidden');
        processingSection.classList.remove('hidden');

        // Process locally
        fetchTriageData(transcript);
    }

    function fetchTriageData(transcript = "") {
        // Simulate processing delay for AI analysis
        setTimeout(() => {
            const departments = ['General Medicine', 'Cardiology', 'Dermatology', 'Neurology', 'Orthopedics', 'Pediatrics'];
            let determinedDept = "General Medicine";
            
            const text = transcript.toLowerCase();
            if (text) {
                if (text.includes("heart") || text.includes("chest") || text.includes("pressure") || text.includes("dil")) {
                    determinedDept = "Cardiology";
                } else if (text.includes("skin") || text.includes("rash") || text.includes("itch") || text.includes("khujli")) {
                    determinedDept = "Dermatology";
                } else if (text.includes("head") || text.includes("brain") || text.includes("dizzy") || text.includes("sir dard")) {
                    determinedDept = "Neurology";
                } else if (text.includes("bone") || text.includes("fracture") || text.includes("joint") || text.includes("knee") || text.includes("back") || text.includes("haddi") || text.includes("dard")) {
                    determinedDept = "Orthopedics";
                } else if (text.includes("child") || text.includes("baby") || text.includes("kid") || text.includes("bacha") || text.includes("bachhe")) {
                    determinedDept = "Pediatrics";
                } else if (text.includes("stomach") || text.includes("fever") || text.includes("cold") || text.includes("cough") || text.includes("bukhar") || text.includes("pet")) {
                    determinedDept = "General Medicine";
                }
            } else {
                // Default to a random one if no words captured or processing non-audio media
                determinedDept = departments[Math.floor(Math.random() * departments.length)];
            }

            const randomQueue = Math.floor(Math.random() * 100) + 1;
            const randomId = Math.floor(Math.random() * 10000);
            const randomRoom = Math.floor(Math.random() * 50) + 101;

            const resultData = {
                patient_id: `PT-${randomId}`,
                queue_number: `Q-${randomQueue}`,
                room_number: `Room ${randomRoom}`,
                department: determinedDept,
                urgency: "Medium"
            };

            displayResult(resultData);

            // Send to Admin Dashboard
            fetch('http://localhost:3001/api/responses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: 'voice',
                    transcript: transcript,
                    department: resultData.department,
                    patientId: resultData.patient_id,
                    queueNumber: resultData.queue_number,
                    roomNumber: resultData.room_number,
                    urgency: resultData.urgency
                })
            }).catch(e => console.error("Admin dashboard not reachable:", e));
        }, 1500);
    }

    function displayResult(data) {
        // Hide processing, show result
        processingSection.classList.add('hidden');
        resultSection.classList.remove('hidden');
        resultSection.style.display = 'flex'; // Override .hidden display

        // Update UI with data
        deptText.textContent = data.department || 'General Medicine';
        roomText.textContent = data.room_number || 'Room 101';
        queueNumber.textContent = data.queue_number || 'Q-1';

        // Update Icon based on department
        if (data.department === 'Cardiology') {
            deptIcon.className = 'fa-solid fa-heart';
            deptIcon.style.color = 'var(--danger)';
        } else if (data.department === 'Dermatology') {
            deptIcon.className = 'fa-solid fa-hand-dots';
            deptIcon.style.color = 'var(--secondary)';
        } else {
            deptIcon.className = 'fa-solid fa-user-doctor';
            deptIcon.style.color = 'var(--primary)';
        }

        // Generate QR Code
        qrcodeContainer.innerHTML = ''; // Clear previous
        new QRCode(qrcodeContainer, {
            text: JSON.stringify({ id: data.patient_id, queue: data.queue_number }),
            width: 200,
            height: 200,
            colorDark: "#0F172A",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    }

    resetBtn.addEventListener('click', () => {
        // Reset UI
        resultSection.classList.add('hidden');
        resultSection.style.display = 'none';
        micSection.classList.remove('hidden');

        micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        promptText.textContent = "Tap the mic and tell us your symptoms";
        subPrompt.textContent = "\"Bhaiya, mujhe bukhar hai...\"";

        // Clear media
        if (mediaPreviewContainer) mediaPreviewContainer.innerHTML = '';
        if (mediaReviewSection) mediaReviewSection.style.display = 'none';
        if (uploadInput) uploadInput.value = '';
        if (uploadButtonsGroup) uploadButtonsGroup.style.display = 'flex';
        if (liveVideoSection) liveVideoSection.style.display = 'none';
    });
});
