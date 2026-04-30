document.addEventListener('DOMContentLoaded', () => {
    const chatMessages = document.getElementById('chatMessages');
    const userInput = document.getElementById('userInput');
    const sendBtn = document.getElementById('sendBtn');
    const imageUpload = document.getElementById('imageUpload');

    // Conversation state
    let chatHistory = [];
    let uploadedImages = [];
    
    // Initial bot message
    setTimeout(() => {
        const initialMessage = "Hello, I'm the QuickOPD AI Assistant. Can you please describe the patient's current situation or symptoms?";
        addBotMessage(initialMessage);
        chatHistory.push({ role: 'bot', text: initialMessage });
    }, 500);

    function addBotMessage(text, quickReplies = []) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message bot';
        msgDiv.innerHTML = text;
        
        if (quickReplies.length > 0) {
            const repliesContainer = document.createElement('div');
            repliesContainer.className = 'quick-replies';
            quickReplies.forEach(reply => {
                const btn = document.createElement('button');
                btn.className = 'quick-reply-btn';
                btn.textContent = reply;
                btn.onclick = () => {
                    userInput.value = reply;
                    handleSend();
                };
                repliesContainer.appendChild(btn);
            });
            msgDiv.appendChild(repliesContainer);
        }
        
        chatMessages.appendChild(msgDiv);
        scrollToBottom();
    }

    function addUserMessage(text, historyIndex) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message user';
        msgDiv.style.position = 'relative';

        const textSpan = document.createElement('span');
        textSpan.textContent = text;
        msgDiv.appendChild(textSpan);

        if (historyIndex !== undefined) {
            const editBtn = document.createElement('button');
            editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            editBtn.style.marginLeft = '10px';
            editBtn.style.background = 'none';
            editBtn.style.border = 'none';
            editBtn.style.color = 'inherit';
            editBtn.style.cursor = 'pointer';
            editBtn.style.fontSize = '0.9rem';
            editBtn.style.opacity = '0.8';

            editBtn.onclick = () => {
                const newText = prompt("Edit your message:", textSpan.textContent);
                if (newText !== null && newText.trim() !== "") {
                    const trimmedText = newText.trim();
                    textSpan.textContent = trimmedText;

                    // Update chat history
                    chatHistory[historyIndex].text = trimmedText;

                    // Remove all messages after this one from DOM
                    let nextSibling = msgDiv.nextSibling;
                    while (nextSibling) {
                        const toRemove = nextSibling;
                        nextSibling = nextSibling.nextSibling;
                        toRemove.remove();
                    }

                    // Remove from chatHistory array
                    chatHistory = chatHistory.slice(0, historyIndex + 1);

                    // Re-evaluate from this point
                    processInput(trimmedText);
                }
            };
            msgDiv.appendChild(editBtn);
        }

        chatMessages.appendChild(msgDiv);
        scrollToBottom();
    }

    function addImageMessage(file) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message user';
        
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.style.maxWidth = '100%';
        img.style.borderRadius = '0.5rem';
        img.style.marginTop = '0.5rem';
        
        msgDiv.appendChild(img);
        chatMessages.appendChild(msgDiv);
        scrollToBottom();
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    async function processInput(text) {
        // Show loading state
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'message bot loading-msg';
        loadingDiv.innerHTML = '<i class="fa-solid fa-ellipsis fa-fade"></i>';
        chatMessages.appendChild(loadingDiv);
        scrollToBottom();
        
        try {
            // Permanently use offline local logic
            const data = await window.generateLocalBotResponse(chatHistory);

            loadingDiv.remove();
            
            // Add bot's response to history and UI
            chatHistory.push({ role: 'bot', text: data.message });
            addBotMessage(data.message, data.quick_replies || []);

            if (data.conclusion_reached) {
                setTimeout(() => {
                    addBotMessage("<strong>Triage Complete.</strong> A summary has been generated for the doctor. Please proceed to the nearest center or wait for your booked ambulance if requested.");
                    
                    // Send to Admin Dashboard
                    fetch('http://localhost:3001/api/responses', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            source: 'questionnaire',
                            chatHistory: chatHistory,
                            department: 'TBD',
                            patientName: (localStorage.getItem('quickopd_user') ? JSON.parse(localStorage.getItem('quickopd_user')).fullName : 'Anonymous'),
                            patientId: 'PT-' + Math.floor(Math.random() * 10000),
                            queueNumber: 'Q-' + (Math.floor(Math.random() * 100) + 1),
                            roomNumber: 'Room ' + (Math.floor(Math.random() * 50) + 101),
                            urgency: 'Medium'
                        })
                    }).catch(e => console.error("Admin dashboard not reachable:", e));

                    // Add download PDF buttons
                    const downloadBtnDiv = document.createElement('div');
                    downloadBtnDiv.style.display = 'flex';
                    downloadBtnDiv.style.flexDirection = 'column';
                    downloadBtnDiv.style.gap = '0.75rem';
                    downloadBtnDiv.style.alignItems = 'center';
                    downloadBtnDiv.style.marginTop = '1.5rem';
                    
                    downloadBtnDiv.innerHTML = `
                        <button id="downloadSummaryBtn" class="btn btn-primary" style="padding: 0.5rem 1rem; border-radius: 2rem; border: none; background-color: var(--primary); color: white; cursor: pointer; font-family: 'Outfit', sans-serif; width: 100%; max-width: 300px;"><i class="fa-solid fa-file-pdf"></i> Download Triage Summary (PDF)</button>
                    `;
                    chatMessages.appendChild(downloadBtnDiv);
                    scrollToBottom();

                    const generatePdf = (type) => {
                        // Gather user details
                        let userStr = localStorage.getItem('quickopd_user');
                        let user = userStr ? JSON.parse(userStr) : {};
                        let locStr = sessionStorage.getItem('userLocation');
                        let loc = locStr ? JSON.parse(locStr) : null;
                        
                        let extractedName = user.fullName || 'Not specified';
                        let extractedAge = 'Not specified';
                        let extractedBlood = 'Not specified';
                        let extractedGender = 'Not specified';

                        // Parse demographics from the chat history
                        const userMsgs = chatHistory.filter(m => m.role === 'user' && !m.text.includes('[Image'));
                        if (userMsgs.length >= 9) {
                            const demoMsg = userMsgs[8].text; // The 9th message is the demographics response
                            if (demoMsg && !demoMsg.toLowerCase().includes('prefer not to say')) {
                                const parts = demoMsg.split(',').map(p => p.trim());
                                if (parts.length >= 1 && parts[0]) extractedName = parts[0];
                                if (parts.length >= 2 && parts[1]) extractedAge = parts[1];
                                if (parts.length >= 3 && parts[2]) extractedBlood = parts[2];
                                if (parts.length >= 4 && parts[3]) extractedGender = parts[3];
                            }
                        }
                        
                        // Create temporary container for PDF
                        const reportDiv = document.createElement('div');
                        reportDiv.style.padding = '20px';
                        reportDiv.style.fontFamily = 'Arial, sans-serif';
                        reportDiv.style.color = '#333';
                        
                        // Header
                        reportDiv.innerHTML += `
                            <div style="text-align: center; border-bottom: 2px solid #4F46E5; padding-bottom: 10px; margin-bottom: 20px;">
                                <h1 style="color: #4F46E5; margin: 0; font-size: 28px;">QuickOPD</h1>
                                <h2 style="color: #666; margin: 5px 0 0 0; font-size: 18px;">Pre-Triage Medical Report</h2>
                            </div>
                        `;
                        
                        // Patient Details
                        reportDiv.innerHTML += `
                            <div style="margin-bottom: 20px; background: #f3f4f6; padding: 15px; border-radius: 8px; border-left: 4px solid #4F46E5;">
                                <h3 style="margin-top: 0; color: #4F46E5; border-bottom: 1px solid #d1d5db; padding-bottom: 5px;">Patient Details</h3>
                                <table style="width: 100%; font-size: 14px; color: #374151;">
                                    <tr>
                                        <td style="padding: 4px 0;"><strong>Name:</strong> ${extractedName}</td>
                                        <td style="padding: 4px 0;"><strong>Age:</strong> ${extractedAge}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 4px 0;"><strong>Phone:</strong> ${user.phone || 'Not specified'}</td>
                                        <td style="padding: 4px 0;"><strong>Gender:</strong> ${extractedGender}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 4px 0;"><strong>Blood Group:</strong> ${extractedBlood}</td>
                                        <td style="padding: 4px 0;"></td>
                                    </tr>
                                </table>
                            </div>
                        `;

                        // Pointers (Results Summary)
                        let pointersHtml = '<div style="margin-bottom: 20px;"><h3 style="color: #4F46E5; border-bottom: 1px solid #d1d5db; padding-bottom: 5px;">Triage Summary</h3><ul style="color: #374151;">';
                        chatHistory.forEach(msg => {
                            if (msg.role === 'user' && !msg.text.includes('[Image uploaded by user]')) {
                                pointersHtml += `<li style="margin-bottom: 10px; background: #fff1f2; padding: 8px; border-radius: 6px; border-left: 3px solid #f43f5e;"><strong style="color: #e11d48;">Patient Reported:</strong> <span style="color: #1f2937;">${msg.text}</span></li>`;
                            } else if (msg.role === 'bot') {
                                // Strip HTML tags for cleaner PDF
                                const cleanText = msg.text.replace(/<[^>]*>?/gm, '');
                                pointersHtml += `<li style="margin-bottom: 10px; background: #ecfdf5; padding: 8px; border-radius: 6px; border-left: 3px solid #10b981;"><strong style="color: #059669;">AI Assessment:</strong> <span style="color: #1f2937;">${cleanText}</span></li>`;
                            }
                        });
                        pointersHtml += '</ul></div>';
                        reportDiv.innerHTML += pointersHtml;

                        // Images
                        if (uploadedImages.length > 0) {
                            let imgHtml = '<div style="margin-bottom: 20px;"><h3 style="color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px;">Uploaded Media</h3><div style="display: flex; gap: 10px; flex-wrap: wrap;">';
                            uploadedImages.forEach(src => {
                                imgHtml += `<img src="${src}" style="max-width: 200px; max-height: 200px; border-radius: 8px; border: 1px solid #ccc;"/>`;
                            });
                            imgHtml += '</div></div>';
                            reportDiv.innerHTML += imgHtml;
                        }

                        // Footer
                        const timeStr = new Date().toLocaleString();
                        const locText = loc ? `Lat: ${loc.latitude.toFixed(4)}, Lng: ${loc.longitude.toFixed(4)}` : 'Not provided';
                        reportDiv.innerHTML += `
                            <div style="margin-top: 40px; padding-top: 10px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center;">
                                Generated on: ${timeStr} | Location: ${locText}
                            </div>
                        `;

                        reportDiv.style.backgroundColor = '#ffffff';

                        const opt = {
                            margin:       0.5,
                            filename:     'QuickOPD-Triage-Summary.pdf',
                            image:        { type: 'jpeg', quality: 0.98 },
                            html2canvas:  { scale: 2, useCORS: true },
                            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
                        };
                        
                        downloadBtnDiv.style.display = 'none';
                        html2pdf().set(opt).from(reportDiv).save().then(() => {
                            downloadBtnDiv.style.display = 'flex';
                        });
                    };

                    document.getElementById('downloadSummaryBtn').addEventListener('click', () => generatePdf('summary'));
                }, 1500);
            }
        } catch (error) {
            loadingDiv.remove();
            console.error('Error fetching AI response:', error);
            addBotMessage(`<strong>System Error:</strong> ${error.message}`);
        }
    }

    function handleSend() {
        const text = userInput.value.trim();
        if (text) {
            chatHistory.push({ role: 'user', text: text });
            const historyIndex = chatHistory.length - 1;
            addUserMessage(text, historyIndex);
            userInput.value = '';
            processInput(text);
        }
    }

    sendBtn.addEventListener('click', handleSend);
    userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });

    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const imgUrl = URL.createObjectURL(file);
            uploadedImages.push(imgUrl);
            addImageMessage(file);
            chatHistory.push({ role: 'user', text: '[Image uploaded by user]' });
            setTimeout(() => {
                processInput('[User has uploaded an image of their physical condition. Acknowledge this and ask any relevant follow up questions.]');
            }, 1000);
        }
    });
});
