document.addEventListener('DOMContentLoaded', () => {
    // Tab switching logic
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));
            
            tab.classList.add('active');
            document.getElementById(tab.dataset.target).classList.add('active');
        });
    });

    // Phone Login Logic
    const phoneSubmitBtn = document.getElementById('phoneSubmitBtn');
    const phoneOtpGroup = document.getElementById('phoneOtpGroup');
    const phoneNumberInput = document.getElementById('phoneNumberInput');
    const phoneOtpInput = document.getElementById('phoneOtpInput');
    
    let phoneOtpSent = false;
    let generatedPhoneOtp = null;

    phoneSubmitBtn.addEventListener('click', () => {
        if (!phoneOtpSent) {
            const phoneNumber = phoneNumberInput.value.trim();
            if (!phoneNumber) {
                alert("Please enter a valid phone number.");
                return;
            }

            // Simulate sending OTP
            phoneSubmitBtn.textContent = 'Sending...';
            setTimeout(() => {
                // Generate a random 6-digit OTP
                generatedPhoneOtp = Math.floor(100000 + Math.random() * 900000).toString();
                
                phoneOtpGroup.classList.remove('hidden');
                phoneSubmitBtn.textContent = 'Login';
                phoneOtpSent = true;
                
                // Simulate receiving an SMS via alert
                alert(`[SMS Simulator] Your QuickOPD verification code is: ${generatedPhoneOtp}`);
            }, 800);
        } else {
            // Verify OTP
            const enteredOtp = phoneOtpInput.value.trim();
            if (!enteredOtp) {
                alert("Please enter the OTP.");
                return;
            }

            if (enteredOtp === generatedPhoneOtp) {
                phoneSubmitBtn.textContent = 'Logging in...';
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 800);
            } else {
                alert("Invalid OTP. Please check the code and try again.");
            }
        }
    });

    // Email Login Logic
    const emailMethodSelect = document.getElementById('emailLoginMethod');
    const emailPasswordGroup = document.getElementById('emailPasswordGroup');
    const emailOtpGroup = document.getElementById('emailOtpGroup');
    const emailSubmitBtn = document.getElementById('emailSubmitBtn');
    let emailOtpSent = false;

    emailMethodSelect.addEventListener('change', (e) => {
        if (e.target.value === 'otp') {
            emailPasswordGroup.classList.add('hidden');
            emailSubmitBtn.textContent = 'Get OTP';
            emailOtpSent = false;
        } else {
            emailPasswordGroup.classList.remove('hidden');
            emailOtpGroup.classList.add('hidden');
            emailSubmitBtn.textContent = 'Login';
        }
    });

    // Helper function for API login
    const performLogin = async (identifier, password, btnElement) => {
        const originalText = btnElement.textContent;
        btnElement.textContent = 'Logging in...';
        btnElement.disabled = true;

        try {
            const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
            const response = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, password })
            });

            // Check if response is JSON
            const contentType = response.headers.get("content-type");
            if (contentType && contentType.indexOf("application/json") !== -1) {
                const data = await response.json();
                
                if (response.ok) {
                    // Save user session
                    const sessionData = {
                        ...data.user,
                        sessionExpiry: new Date().getTime() + 60 * 60 * 1000 // 1 hour from now
                    };
                    localStorage.setItem('quickopd_user', JSON.stringify(sessionData));
                    
                    // Automatically switch language if they have a preference
                    if (data.user.preferredLanguage) {
                        localStorage.setItem('quickopd_lang', data.user.preferredLanguage);
                        if (data.user.preferredLanguage === 'en') {
                            document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
                            document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=.${location.hostname}; path=/;`;
                        } else {
                            document.cookie = `googtrans=/en/${data.user.preferredLanguage}; path=/`;
                            document.cookie = `googtrans=/en/${data.user.preferredLanguage}; domain=.${location.hostname}; path=/`;
                        }
                    }
                    
                    window.location.href = 'index.html';
                } else {
                    alert(data.error || 'Login failed');
                    btnElement.textContent = originalText;
                    btnElement.disabled = false;
                }
            } else {
                // If the server returns HTML (like a 404 page), it means the endpoint is missing
                console.error("Received non-JSON response from server. Status:", response.status);
                alert('Server endpoint missing. Please RESTART your Node.js server to apply the new backend changes!');
                btnElement.textContent = originalText;
                btnElement.disabled = false;
            }
            
        } catch (error) {
            console.error('Login error:', error);
            alert('Network error. Make sure the server is running.');
            btnElement.textContent = originalText;
            btnElement.disabled = false;
        }
    };

    emailSubmitBtn.addEventListener('click', async () => {
        const email = document.getElementById('emailInput').value.trim();
        if (!email) {
            alert('Please enter your email address');
            return;
        }

        if (emailMethodSelect.value === 'otp' && !emailOtpSent) {
            emailSubmitBtn.textContent = 'Sending OTP...';
            emailSubmitBtn.disabled = true;

            try {
                const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
                const response = await fetch(`${baseUrl}/api/auth/send-otp`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });

                if (response.ok) {
                    const data = await response.json();
                    emailOtpGroup.classList.remove('hidden');
                    emailSubmitBtn.textContent = 'Login';
                    emailOtpSent = true;
                    if (data.previewUrl) {
                        console.log("OTP Email sent! Check server console for Ethereal Preview URL:", data.previewUrl);
                    }
                } else {
                    const data = await response.json();
                    alert(data.error || 'Failed to send OTP');
                    emailSubmitBtn.textContent = 'Get OTP';
                }
            } catch (error) {
                console.error('Error:', error);
                alert('Network error. Make sure the server is running.');
                emailSubmitBtn.textContent = 'Get OTP';
            } finally {
                emailSubmitBtn.disabled = false;
            }

        } else if (emailMethodSelect.value === 'otp' && emailOtpSent) {
            const otpInput = emailOtpGroup.querySelector('input');
            const otp = otpInput.value.trim();
            if (!otp) {
                alert('Please enter the OTP');
                return;
            }

            const originalText = emailSubmitBtn.textContent;
            emailSubmitBtn.textContent = 'Verifying...';
            emailSubmitBtn.disabled = true;

            try {
                const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
                const response = await fetch(`${baseUrl}/api/auth/verify-otp`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, otp })
                });

                if (response.ok) {
                    const data = await response.json();
                    // Save user session
                    const sessionData = {
                        ...data.user,
                        sessionExpiry: new Date().getTime() + 60 * 60 * 1000 // 1 hour from now
                    };
                    localStorage.setItem('quickopd_user', JSON.stringify(sessionData));
                    
                    // Language preference
                    if (data.user.preferredLanguage) {
                        localStorage.setItem('quickopd_lang', data.user.preferredLanguage);
                        if (data.user.preferredLanguage === 'en') {
                            document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
                            document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=.${location.hostname}; path=/;`;
                        } else {
                            document.cookie = `googtrans=/en/${data.user.preferredLanguage}; path=/`;
                            document.cookie = `googtrans=/en/${data.user.preferredLanguage}; domain=.${location.hostname}; path=/`;
                        }
                    }
                    
                    window.location.href = 'index.html';
                } else {
                    const data = await response.json();
                    alert(data.error || 'Invalid OTP');
                    emailSubmitBtn.textContent = originalText;
                    emailSubmitBtn.disabled = false;
                }
            } catch (error) {
                console.error('Error:', error);
                alert('Network error. Make sure the server is running.');
                emailSubmitBtn.textContent = originalText;
                emailSubmitBtn.disabled = false;
            }

        } else if (emailMethodSelect.value === 'password') {
            const password = document.getElementById('emailPasswordInput').value;
            if (!password) {
                alert('Please enter both email and password');
                return;
            }
            performLogin(email, password, emailSubmitBtn);
        }
    });

    // Username Login Logic
    const usernameSubmitBtn = document.getElementById('usernameSubmitBtn');
    usernameSubmitBtn.addEventListener('click', () => {
        const username = document.getElementById('usernameInput').value.trim();
        const password = document.getElementById('usernamePasswordInput').value;
        if (!username || !password) {
            alert('Please enter both username and password');
            return;
        }
        performLogin(username, password, usernameSubmitBtn);
    });
});
