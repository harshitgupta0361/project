document.addEventListener('DOMContentLoaded', () => {
    // Inject the HTML structure
    const widgetHTML = `
        <div id="floating-chat-widget">
            <div id="chat-window">
                <div class="fc-header">
                    <span><i class="fa-solid fa-robot"></i> AI Health Assistant</span>
                    <button id="fc-close-btn"><i class="fa-solid fa-times"></i></button>
                </div>
                <div class="fc-messages" id="fc-messages"></div>
                <div class="fc-input-area">
                    <input type="text" id="fc-input" placeholder="Type your symptoms..." autocomplete="off">
                    <button id="fc-send-btn"><i class="fa-solid fa-paper-plane"></i></button>
                </div>
            </div>
            <button id="chat-toggle-btn"><i class="fa-solid fa-comment-medical"></i></button>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', widgetHTML);

    const toggleBtn = document.getElementById('chat-toggle-btn');
    const closeBtn = document.getElementById('fc-close-btn');
    const chatWindow = document.getElementById('chat-window');
    const messagesContainer = document.getElementById('fc-messages');
    const inputField = document.getElementById('fc-input');
    const sendBtn = document.getElementById('fc-send-btn');

    let chatHistory = [];
    let isOpen = false;

    // Toggle chat window
    function toggleChat() {
        isOpen = !isOpen;
        if (isOpen) {
            chatWindow.classList.add('active');
            toggleBtn.innerHTML = '<i class="fa-solid fa-times"></i>';
            if (chatHistory.length === 0) {
                initChat();
            }
        } else {
            chatWindow.classList.remove('active');
            toggleBtn.innerHTML = '<i class="fa-solid fa-comment-medical"></i>';
        }
    }

    toggleBtn.addEventListener('click', toggleChat);
    closeBtn.addEventListener('click', toggleChat);

    function addMessage(text, isUser = false, quickReplies = []) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `fc-msg ${isUser ? 'user' : 'bot'}`;
        msgDiv.innerHTML = text;
        
        if (quickReplies && quickReplies.length > 0) {
            const qrContainer = document.createElement('div');
            qrContainer.className = 'fc-quick-replies';
            quickReplies.forEach(reply => {
                const btn = document.createElement('button');
                btn.className = 'fc-qr-btn';
                btn.textContent = reply;
                btn.onclick = () => {
                    inputField.value = reply;
                    handleSend();
                };
                qrContainer.appendChild(btn);
            });
            msgDiv.appendChild(qrContainer);
        }

        messagesContainer.appendChild(msgDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    function initChat() {
        const initialMessage = "Hello! I'm the QuickOPD AI Assistant. How can I help you today? Please describe any symptoms you are experiencing.";
        addMessage(initialMessage, false);
        chatHistory.push({ role: 'bot', text: initialMessage });
    }

    async function handleSend() {
        const text = inputField.value.trim();
        if (!text) return;

        addMessage(text, true);
        chatHistory.push({ role: 'user', text: text });
        inputField.value = '';

        // Add loading indicator
        const loadingId = 'loading-' + Date.now();
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'fc-msg bot';
        loadingDiv.id = loadingId;
        loadingDiv.innerHTML = '<i class="fa-solid fa-ellipsis fa-fade"></i>';
        messagesContainer.appendChild(loadingDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;

        try {
            // Permanently use offline local logic
            const data = await window.generateLocalBotResponse(chatHistory);

            if(document.getElementById(loadingId)) document.getElementById(loadingId).remove();

            chatHistory.push({ role: 'bot', text: data.message });
            addMessage(data.message, false, data.quick_replies);

            if (data.conclusion_reached) {
                setTimeout(() => {
                    addMessage("<strong>Session Complete.</strong> A summary has been noted. Please proceed to the nearest center.", false);
                }, 1500);
            }

        } catch (error) {
            if(document.getElementById(loadingId)) document.getElementById(loadingId).remove();
            console.error('Chatbot error:', error);
            addMessage(`<strong>System Error:</strong> ${error.message}`, false);
        }
    }

    sendBtn.addEventListener('click', handleSend);
    inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });
});
