/**
 * permission.js
 * Requests microphone permission in a full browser tab for Venice AI Assistant.
 * Chrome does not allow permission bubbles inside extension sidebars/popups.
 */

const grantBtn = document.getElementById('grant-btn');
const statusMsg = document.getElementById('status-msg');

async function requestMicrophone() {
    grantBtn.disabled = true;
    grantBtn.textContent = 'Requesting access...';
    statusMsg.className = 'status-msg';
    statusMsg.style.display = 'none';

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        // Immediately stop the media tracks since we only needed the permission grant
        stream.getTracks().forEach(track => track.stop());

        statusMsg.innerHTML = '<strong>✅ Microphone permission granted!</strong><br>Returning to sidebar in a moment...';
        statusMsg.className = 'status-msg success';
        statusMsg.style.display = 'block';
        grantBtn.style.display = 'none';

        // Notify extension components (sidebar / chat controller)
        try {
            chrome.runtime.sendMessage({ type: 'MIC_PERMISSION_GRANTED' });
        } catch (e) {
            // Context might be closing
        }

        // Automatically close this helper tab after a brief delay
        setTimeout(() => {
            window.close();
        }, 1500);
    } catch (err) {
        console.error('[Permission] Microphone request error:', err);
        grantBtn.disabled = false;
        grantBtn.textContent = 'Try Again';

        let advice = 'Please try clicking the button again.';
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            advice = 'Access was denied. Please click the permissions / padlock icon in your browser address bar and set Microphone to <strong>"Allow"</strong>.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            advice = 'No microphone device was detected on your computer.';
        }

        statusMsg.innerHTML = `<strong>❌ Could not access microphone</strong><br>${advice}`;
        statusMsg.className = 'status-msg error';
        statusMsg.style.display = 'block';
    }
}

if (grantBtn) {
    grantBtn.addEventListener('click', requestMicrophone);
}

// Auto-trigger on page load
window.addEventListener('DOMContentLoaded', () => {
    // Attempt auto-request; if user activation is required, the user clicks the button
    requestMicrophone();
});
