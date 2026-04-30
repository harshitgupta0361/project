document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('signupForm');
    const signupSubmitBtn = document.getElementById('signupSubmitBtn');
    const errorContainer = document.getElementById('errorContainer');

    const showError = (msg) => {
        errorContainer.textContent = msg;
        errorContainer.classList.remove('hidden');
    };

    const clearError = () => {
        errorContainer.textContent = '';
        errorContainer.classList.add('hidden');
    };

    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const fullName = document.getElementById('fullName').value.trim();
        const phone = document.getElementById('phone').value.trim();
        const email = document.getElementById('email').value.trim();
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        const langMap = {
            'English': 'en', 'Hindi (हिंदी)': 'hi', 'Bengali (বাংলা)': 'bn', 'Telugu (తెలుగు)': 'te',
            'Marathi (मराठी)': 'mr', 'Tamil (தமிழ்)': 'ta', 'Urdu (اردو)': 'ur', 'Gujarati (ગુજરાતી)': 'gu',
            'Kannada (ಕನ್ನಡ)': 'kn', 'Odia (ଓଡ଼ିଆ)': 'or', 'Malayalam (മലയാളം)': 'ml', 'Punjabi (ਪੰਜਾਬੀ)': 'pa',
            'Assamese (অসমীয়া)': 'as'
        };
        const langInput = document.getElementById('language').value.trim();
        const preferredLanguage = langMap[langInput] || 'en';

        if (password !== confirmPassword) {
            showError('Passwords do not match.');
            return;
        }

        if (password.length < 6) {
            showError('Password must be at least 6 characters long.');
            return;
        }

        signupSubmitBtn.textContent = 'Creating Account...';
        signupSubmitBtn.disabled = true;

        try {
            // Determine the correct API URL depending on how the file was opened
            const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
            
            const response = await fetch(`${baseUrl}/api/auth/signup`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    fullName,
                    phone,
                    email,
                    username,
                    password,
                    preferredLanguage
                })
            });

            const data = await response.json();

            if (response.ok) {
                alert('Account created successfully! Please log in.');
                window.location.href = 'login.html';
            } else {
                showError(data.error || 'Failed to create account. Please try again.');
                signupSubmitBtn.textContent = 'Sign Up';
                signupSubmitBtn.disabled = false;
            }
        } catch (error) {
            console.error('Error during signup:', error);
            if (window.location.protocol === 'file:') {
                 showError('Network error. Make sure your Node.js backend server (server.js) is currently running.');
            } else {
                 showError('Network error. Please try again later.');
            }
            signupSubmitBtn.textContent = 'Sign Up';
            signupSubmitBtn.disabled = false;
        }
    });
});
