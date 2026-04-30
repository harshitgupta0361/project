document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Theme Preference
    const savedTheme = localStorage.getItem('quickopd_theme');
    if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark-mode');
        document.documentElement.classList.remove('light-mode');
    } else if (savedTheme === 'light') {
        document.documentElement.classList.add('light-mode');
        document.documentElement.classList.remove('dark-mode');
    }

    // 2. Check if user is logged in
    let user = JSON.parse(localStorage.getItem('quickopd_user') || 'null');
    
    // Check session expiry
    if (user && user.sessionExpiry) {
        if (new Date().getTime() > user.sessionExpiry) {
            localStorage.removeItem('quickopd_user');
            user = null;
            const isAuthPage = window.location.pathname.includes('login.html') || window.location.pathname.includes('signup.html');
            if (!isAuthPage) {
                alert('Your session has expired. Please log in again.');
                window.location.href = 'login.html';
                return;
            }
        }
    }

    const pathname = window.location.pathname;
    const isAuthPage = pathname.includes('login.html') || pathname.includes('signup.html');
    const isHomePage = pathname === '/' || pathname.endsWith('index.html') || pathname.endsWith('public/') || (pathname.endsWith('/') && !pathname.includes('.html'));
    
    // Guest Mode Access Control: Redirect if trying to access restricted pages
    if (!user && !isAuthPage && !isHomePage) {
        alert('Please log in or sign up to access this feature.');
        window.location.href = 'login.html';
        return;
    }
    
    // Guest Mode UI Restrictions: Disable AI features on Home Page
    if (!user && isHomePage) {
        const restrictLinks = () => {
            const triageBtn = document.querySelector('a[href="triage.html"]');
            const aiBtn = document.querySelector('a[href="questionnaire.html"]');
            const navLinks = document.querySelectorAll('.nav-links a[href="triage.html"], .nav-links a[href="questionnaire.html"]');
            
            [triageBtn, aiBtn, ...navLinks].forEach(btn => {
                if (btn) {
                    btn.removeAttribute('href');
                    // Remove old listeners and prevent default
                    const clone = btn.cloneNode(true);
                    btn.parentNode.replaceChild(clone, btn);
                    clone.addEventListener('click', (e) => {
                        e.preventDefault();
                        alert('Guest Mode: Please log in to use AI features.');
                        window.location.href = 'login.html';
                    });
                }
            });
            
            // Disable floating chat
            const chatTrigger = document.getElementById('chat-trigger');
            if (chatTrigger) {
                const newChatTrigger = chatTrigger.cloneNode(true);
                chatTrigger.parentNode.replaceChild(newChatTrigger, chatTrigger);
                newChatTrigger.addEventListener('click', (e) => {
                    e.preventDefault();
                    alert('Guest Mode: Please log in to chat with the Medical Assistant.');
                    window.location.href = 'login.html';
                });
            }
        };
        
        // Run immediately and wait slightly for elements to render
        restrictLinks();
        setTimeout(restrictLinks, 500);
    }

    const navbars = document.querySelectorAll('.navbar');
    
    navbars.forEach(navbar => {
        let navLinks = navbar.querySelector('.nav-links');
        if (!navLinks) {
            navLinks = document.createElement('div');
            navLinks.className = 'nav-links';
            navbar.appendChild(navLinks);
        }

        const isAuthPage = window.location.href.includes('login.html') || window.location.href.includes('signup.html');

        // Inject language selector if it doesn't exist
        if (!navLinks.querySelector('.custom-lang-select')) {
            const langHtml = `
                <select class="language-select custom-lang-select notranslate" onchange="changeLanguage(this.value)" style="padding: 0.5rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--background); color: var(--text-main); font-family: 'Inter', sans-serif; cursor: pointer; outline: none;">
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिंदी)</option>
                    <option value="bn">Bengali (বাংলা)</option>
                    <option value="te">Telugu (తెలుగు)</option>
                    <option value="mr">Marathi (मराठी)</option>
                    <option value="ta">Tamil (தமிழ்)</option>
                    <option value="ur">Urdu (اردو)</option>
                    <option value="gu">Gujarati (ગુજરાતી)</option>
                    <option value="kn">Kannada (ಕನ್ನಡ)</option>
                    <option value="or">Odia (ଓଡ଼ିଆ)</option>
                    <option value="ml">Malayalam (മലയാളം)</option>
                    <option value="pa">Punjabi (ਪੰਜਾਬੀ)</option>
                    <option value="as">Assamese (অসমীয়া)</option>
                </select>
            `;
            navLinks.insertAdjacentHTML('afterbegin', langHtml);
        }

        if (user) {
            const loginBtn = navLinks.querySelector('.login-btn');
            if (loginBtn) loginBtn.remove();
            
            if (!navLinks.querySelector('.dropdown-container')) {
                const profileHtml = `
                    <div class="dropdown-container" id="userDropdown">
                        <button class="btn" style="background: rgba(79, 70, 229, 0.1); padding: 0.5rem 1rem; border-radius: 2rem; color: var(--primary); font-weight: 600; display: flex; align-items: center; gap: 0.5rem; border: 1px solid var(--border);">
                            <i class="fa-solid fa-user-circle"></i> ${user.fullName.split(' ')[0]} <i class="fa-solid fa-chevron-down" style="font-size: 0.8rem;"></i>
                        </button>
                        <div class="dropdown-menu">
                            <button class="dropdown-item" onclick="openModal('accountModal')"><i class="fa-solid fa-id-card"></i> My Account</button>
                            <button class="dropdown-item" onclick="openModal('historyModal')"><i class="fa-solid fa-clock-rotate-left"></i> History</button>
                            <button class="dropdown-item" onclick="openModal('settingsModal')"><i class="fa-solid fa-gear"></i> Settings</button>
                            <hr style="border: none; border-top: 1px solid var(--border); margin: 0.5rem 0;">
                            <button class="dropdown-item danger" onclick="logout()"><i class="fa-solid fa-right-from-bracket"></i> Logout</button>
                        </div>
                    </div>
                `;
                navLinks.insertAdjacentHTML('beforeend', profileHtml);
                
                // Dropdown click logic
                const dropdownContainer = document.getElementById('userDropdown');
                const dropdownBtn = dropdownContainer.querySelector('button');
                
                dropdownBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    dropdownContainer.classList.toggle('active');
                });
                
                document.addEventListener('click', () => {
                    dropdownContainer.classList.remove('active');
                });
            }
        } else if (!isAuthPage) {
            if (!navLinks.querySelector('.login-btn')) {
                const loginHtml = `<a href="login.html" class="btn btn-primary login-btn" style="padding: 0.5rem 1.2rem; border-radius: 2rem;">Login</a>`;
                navLinks.insertAdjacentHTML('beforeend', loginHtml);
            }
        }
    });

    // 3. Inject Modals
    if (user) {
        injectModals(user);
    }

    // 4. Translation Setup
    const currentLang = localStorage.getItem('quickopd_lang') || 'en';

    // Force cookies on load for HTTP environments
    if (window.location.protocol !== 'file:') {
        if (currentLang === 'en') {
            document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=${location.hostname}; path=/;`;
            document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=.${location.hostname}; path=/;`;
        } else {
            document.cookie = `googtrans=/en/${currentLang}; path=/`;
            document.cookie = `googtrans=/en/${currentLang}; domain=${location.hostname}; path=/`;
            document.cookie = `googtrans=/en/${currentLang}; domain=.${location.hostname}; path=/`;
        }
    }

    if (!document.getElementById('google-translate-script')) {
        const gtDiv = document.createElement('div');
        gtDiv.id = 'google_translate_element';
        gtDiv.style.display = 'none';
        document.body.appendChild(gtDiv);

        window.googleTranslateElementInit = function() {
            new google.translate.TranslateElement({
                pageLanguage: 'en',
                includedLanguages: 'en,hi,bn,te,mr,ta,ur,gu,kn,or,ml,pa,as',
                autoDisplay: false
            }, 'google_translate_element');
        };

        const script = document.createElement('script');
        script.id = 'google-translate-script';
        script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        document.body.appendChild(script);
    }

    // Ensure custom dropdowns reflect current language
    setTimeout(() => {
        document.querySelectorAll('.custom-lang-select').forEach(sel => sel.value = currentLang);
    }, 100);

    // Apply translation directly in case cookies are blocked (like on file:// protocol)
    if (currentLang !== 'en') {
        let gtAttempts = 0;
        const gtInterval = setInterval(() => {
            const select = document.querySelector('.goog-te-combo');
            if (select) {
                clearInterval(gtInterval);
                // Wait slightly for Google to attach its internal event listeners before firing change
                setTimeout(() => {
                    if (select.value !== currentLang) {
                        select.value = currentLang;
                        select.dispatchEvent(new Event('change'));
                    }
                }, 400); 
            }
            gtAttempts++;
            if (gtAttempts > 50) clearInterval(gtInterval);
        }, 100);
    }

    // 5. Inject Global Footer
    if (!document.querySelector('footer')) {
        const footerHtml = `
            <footer style="margin-top: auto; padding: 2rem 5%; background: var(--surface); border-top: 1px solid var(--border); text-align: center; color: var(--text-muted); font-size: 0.9rem;">
                <div style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem; max-width: 800px; margin: 0 auto;">
                    <div style="font-family: 'Outfit', sans-serif; font-size: 1.25rem; font-weight: 700; color: var(--primary); display: flex; align-items: center; gap: 0.5rem;">
                        <i class="fa-solid fa-stethoscope"></i> QuickOPD&trade;
                    </div>
                    <p style="margin-bottom: 0.5rem; font-size: 0.85rem;">Pre-Triage Healthcare Portal</p>
                    <div style="display: flex; gap: 1.5rem; justify-content: center; flex-wrap: wrap; margin-bottom: 0.5rem; color: var(--text-main);">
                        <span><i class="fa-solid fa-envelope" style="color: var(--primary);"></i> harshits19gupta@gmail.com</span>
                        <span><i class="fa-solid fa-phone" style="color: var(--primary);"></i> +91 79916 16456</span>
                    </div>
                    <div style="font-size: 0.8rem; margin-top: 0.5rem; border-top: 1px solid var(--border); padding-top: 1rem; width: 100%; max-width: 300px;">
                        &copy; ${new Date().getFullYear()} QuickOPD. All rights reserved.
                    </div>
                </div>
            </footer>
        `;
        document.body.insertAdjacentHTML('beforeend', footerHtml);
    }
});

function injectModals(user) {
    const isDark = document.documentElement.classList.contains('dark-mode') || 
                   (!document.documentElement.classList.contains('light-mode') && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const modalsHtml = `
        <!-- My Account Modal -->
        <div class="modal-overlay" id="accountModal" onclick="closeModal(event, 'accountModal')">
            <div class="modal-content" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fa-solid fa-id-card" style="color: var(--primary);"></i> My Account</h2>
                    <button class="modal-close" onclick="closeModal(null, 'accountModal')"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="modal-body">
                    <div style="display: flex; flex-direction: column; gap: 1rem;">
                        <div style="background: rgba(79,70,229,0.05); padding: 1rem; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 0.2rem;">Full Name</p>
                            <p style="font-weight: 600; font-size: 1.1rem;">${user.fullName}</p>
                        </div>
                        <div style="background: rgba(79,70,229,0.05); padding: 1rem; border-radius: 0.5rem; border: 1px solid var(--border);">
                            <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 0.2rem;">Username</p>
                            <p style="font-weight: 600; font-size: 1.1rem;">@${user.username}</p>
                        </div>
                        <div style="display: flex; gap: 1rem;">
                            <div style="flex: 1; background: rgba(79,70,229,0.05); padding: 1rem; border-radius: 0.5rem; border: 1px solid var(--border);">
                                <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 0.2rem;">Email</p>
                                <p style="font-weight: 500; font-size: 0.95rem; word-break: break-all;">${user.email}</p>
                            </div>
                            <div style="flex: 1; background: rgba(79,70,229,0.05); padding: 1rem; border-radius: 0.5rem; border: 1px solid var(--border);">
                                <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 0.2rem;">Phone</p>
                                <p style="font-weight: 500; font-size: 0.95rem;">${user.phone}</p>
                            </div>
                        </div>
                        <p style="text-align: center; color: var(--text-muted); font-size: 0.8rem; margin-top: 1rem;">Member since ${new Date(user.createdAt).toLocaleDateString()}</p>
                    </div>
                </div>
            </div>
        </div>

        <!-- History Modal -->
        <div class="modal-overlay" id="historyModal" onclick="closeModal(event, 'historyModal')">
            <div class="modal-content" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fa-solid fa-clock-rotate-left" style="color: var(--primary);"></i> Medical History</h2>
                    <button class="modal-close" onclick="closeModal(null, 'historyModal')"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="modal-body" style="max-height: 400px; overflow-y: auto;">
                    <p style="margin-bottom: 1rem; color: var(--text-muted);">Recent triage records and visits.</p>
                    
                    <div style="border-left: 2px solid var(--primary); padding-left: 1rem; margin-bottom: 1.5rem;">
                        <p style="font-size: 0.85rem; color: var(--text-muted);">${new Date().toLocaleDateString()} - Voice Triage</p>
                        <h3 style="font-size: 1.1rem; margin: 0.2rem 0;">Cardiology Consultation</h3>
                        <p style="font-size: 0.9rem;">Symptoms: Chest pain, mild fever.</p>
                        <span style="display: inline-block; background: rgba(16, 185, 129, 0.1); color: var(--secondary); padding: 0.2rem 0.6rem; border-radius: 1rem; font-size: 0.8rem; margin-top: 0.5rem; border: 1px solid rgba(16,185,129,0.3);">Completed</span>
                    </div>

                    <div style="border-left: 2px solid var(--border); padding-left: 1rem;">
                        <p style="font-size: 0.85rem; color: var(--text-muted);">14 days ago - AI Chat</p>
                        <h3 style="font-size: 1.1rem; margin: 0.2rem 0;">General Medicine</h3>
                        <p style="font-size: 0.9rem;">Symptoms: Severe headache, dehydration.</p>
                        <span style="display: inline-block; background: rgba(16, 185, 129, 0.1); color: var(--secondary); padding: 0.2rem 0.6rem; border-radius: 1rem; font-size: 0.8rem; margin-top: 0.5rem; border: 1px solid rgba(16,185,129,0.3);">Completed</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Settings Modal -->
        <div class="modal-overlay" id="settingsModal" onclick="closeModal(event, 'settingsModal')">
            <div class="modal-content" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2 class="modal-title"><i class="fa-solid fa-gear" style="color: var(--primary);"></i> Settings</h2>
                    <button class="modal-close" onclick="closeModal(null, 'settingsModal')"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="modal-body">
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: var(--background); border-radius: 0.5rem; border: 1px solid var(--border); margin-bottom: 1rem;">
                        <div>
                            <p style="font-weight: 600;">Dark Mode</p>
                            <p style="font-size: 0.85rem; color: var(--text-muted);">Toggle dark theme styling</p>
                        </div>
                        <label style="position: relative; display: inline-block; width: 50px; height: 26px;">
                            <input type="checkbox" id="darkModeToggle" onchange="toggleDarkMode(this)" style="opacity: 0; width: 0; height: 0;" ${isDark ? 'checked' : ''}>
                            <span style="position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: var(--border); transition: .4s; border-radius: 34px;">
                                <span style="position: absolute; content: ''; height: 18px; width: 18px; left: 4px; bottom: 4px; background-color: white; transition: .4s; border-radius: 50%; ${isDark ? 'transform: translateX(24px); background-color: var(--primary);' : ''}" id="toggleSlider"></span>
                            </span>
                        </label>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: var(--background); border-radius: 0.5rem; border: 1px solid var(--border);">
                        <div>
                            <p style="font-weight: 600;">Notifications</p>
                            <p style="font-size: 0.85rem; color: var(--text-muted);">SMS and Email alerts</p>
                        </div>
                        <button class="btn btn-primary" style="padding: 0.3rem 0.8rem; font-size: 0.85rem;">Enabled</button>
                    </div>

                    <div style="margin-top: 2rem; border-top: 1px solid var(--border); padding-top: 1.5rem;">
                        <h3 style="color: var(--danger); font-size: 1.1rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-triangle-exclamation"></i> Danger Zone</h3>
                        <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1rem;">Once you delete your account, there is no going back. Please be certain.</p>
                        <button class="btn" style="background: rgba(239, 68, 68, 0.1); color: var(--danger); border: 1px solid rgba(239, 68, 68, 0.3); width: 100%;" onclick="promptDeleteAccount()"><i class="fa-solid fa-trash-can"></i> Delete Account</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalsHtml);
}

window.openModal = function(modalId) {
    // Close dropdown
    const dropdownContainer = document.getElementById('userDropdown');
    if (dropdownContainer) dropdownContainer.classList.remove('active');
    
    // Open modal
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
};

window.closeModal = function(event, modalId) {
    if (event && event.target.id !== modalId) return; // Ignore clicks inside modal content
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
};

window.toggleDarkMode = function(checkbox) {
    const slider = document.getElementById('toggleSlider');
    if (checkbox.checked) {
        document.documentElement.classList.add('dark-mode');
        document.documentElement.classList.remove('light-mode');
        localStorage.setItem('quickopd_theme', 'dark');
        slider.style.transform = 'translateX(24px)';
        slider.style.backgroundColor = 'var(--primary)';
    } else {
        document.documentElement.classList.remove('dark-mode');
        document.documentElement.classList.add('light-mode');
        localStorage.setItem('quickopd_theme', 'light');
        slider.style.transform = 'translateX(0)';
        slider.style.backgroundColor = 'white';
    }
};

window.changeLanguage = function(langCode) {
    localStorage.setItem('quickopd_lang', langCode);
    
    // Set cookies for standard HTTP servers securely
    if (langCode === 'en') {
        document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
        document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=${location.hostname}; path=/;`;
        document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=.${location.hostname}; path=/;`;
    } else {
        document.cookie = `googtrans=/en/${langCode}; path=/`;
        document.cookie = `googtrans=/en/${langCode}; domain=${location.hostname}; path=/`;
        document.cookie = `googtrans=/en/${langCode}; domain=.${location.hostname}; path=/`;
    }
    
    // Instantly trigger translation without reload!
    const select = document.querySelector('.goog-te-combo');
    if (select) {
        select.value = langCode;
        select.dispatchEvent(new Event('change'));
    } else {
        // Fallback
        location.reload();
    }
};

window.logout = function() {
    if (confirm("Are you sure you want to log out?")) {
        localStorage.removeItem('quickopd_user');
        window.location.href = 'login.html';
    }
};

window.promptDeleteAccount = async function() {
    const user = JSON.parse(localStorage.getItem('quickopd_user'));
    if (!user || !user.id) {
        alert("User session not found.");
        return;
    }

    const password = prompt("WARNING: This will permanently delete your account and clear all records.\n\nEnter your password to confirm:");
    
    if (!password) return; // User cancelled or entered empty string

    try {
        const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
        const response = await fetch(`${baseUrl}/api/auth/delete-account`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id, password })
        });

        const data = await response.json();

        if (response.ok) {
            alert(data.message || "Account deleted successfully.");
            localStorage.removeItem('quickopd_user');
            window.location.href = 'login.html';
        } else {
            alert(data.error || "Failed to delete account");
        }
    } catch (error) {
        console.error("Error deleting account:", error);
        alert("Network error. Make sure the server is running.");
    }
};
