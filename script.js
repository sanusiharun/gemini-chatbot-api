document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  const messages = document.getElementById('messages');
  const submitBtn = form.querySelector('button[type="submit"]');
  const clearBtn = document.getElementById('clear-chat');

  // Autosize textarea: grows up to max-height, then scrolls
  const autosize = () => {
    if (!input) return;
    const prev = input.style.height;
    input.style.height = 'auto';
    const next = Math.min(input.scrollHeight, 160); // keep in sync with CSS max-height
    input.style.height = next + 'px';
    // Prevent layout thrash: only scroll form if height changed significantly
    if (prev !== input.style.height) {
      input.scrollTop = input.scrollHeight;
    }
  };
  // Initialize textarea rows and autosize
  if (input && input.tagName.toLowerCase() === 'textarea') {
    input.setAttribute('rows', '1');
    autosize();
    input.addEventListener('input', autosize);
    // Enter to send, Shift+Enter for newline
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        // Avoid duplicate submits while busy
        if (!submitBtn.disabled) {
          form.requestSubmit ? form.requestSubmit() : form.submit();
        }
      }
    });
  }

  function appendMessage(role, text) {
    const row = document.createElement('div');
    row.className = `msg ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'user' ? 'U' : 'B';

    const content = document.createElement('div');
    content.className = 'content';

    const meta = document.createElement('div');
    meta.className = 'meta';
    const username = document.createElement('span');
    username.className = `username ${role}`;
    username.textContent = role === 'user' ? 'You' : 'Bot';
    const timestamp = document.createElement('span');
    timestamp.className = 'timestamp';
    const now = new Date();
    const hh = now.getHours().toString().padStart(2, '0');
    const mm = now.getMinutes().toString().padStart(2, '0');
    timestamp.textContent = `${hh}:${mm}`;
    meta.appendChild(username);
    meta.appendChild(timestamp);

    const textEl = document.createElement('div');
    textEl.className = `message ${role}`;
    textEl.textContent = text;

    content.appendChild(meta);
    content.appendChild(textEl);

    row.appendChild(avatar);
    row.appendChild(content);

    (messages || chatBox).appendChild(row);
    chatBox.scrollTop = chatBox.scrollHeight;
    if (clearBtn) clearBtn.disabled = (messages ? messages.children.length : chatBox.children.length) === 0;
    return textEl; // return the text node so callers can update it
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    input.disabled = busy;
  }

  // Clear chat handler
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      const count = messages ? messages.children.length : chatBox.children.length;
      if (count === 0) return;
      const proceed = window.confirm('Clear all messages?');
      if (!proceed) return;
      if (messages) {
        messages.innerHTML = '';
      } else {
        // Fallback if messages container is missing, avoid removing the button
        Array.from(chatBox.querySelectorAll('.msg, .message')).forEach(el => el.remove());
      }
      clearBtn.disabled = true;
      input.focus();
    });
    // initialize disabled state
    clearBtn.disabled = (messages ? messages.children.length : chatBox.children.length) === 0;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userText = input.value.trim();
    if (!userText) return;

    // Add user message
    appendMessage('user', userText);

    // Add bot placeholder
    const thinkingMsg = appendMessage('bot', 'Thinking…');

    setBusy(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          conversation: [{ role: 'user', content: userText }]
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        thinkingMsg.textContent = 'Failed to get response from server.';
        return;
      }

      const data = await res.json();
      // Backend spec: { result: "<gemini_ai_response>" }
      // Fallback to 'reply' if backend returns that instead.
      const aiText = (typeof data?.result === 'string' && data.result.trim())
        ? data.result.trim()
        : (typeof data?.reply === 'string' && data.reply.trim())
          ? data.reply.trim()
          : null;

      thinkingMsg.textContent = aiText || 'Sorry, no response received.';
    } catch (err) {
      thinkingMsg.textContent = 'Failed to get response from server.';
    } finally {
      setBusy(false);
      input.value = '';
      autosize();
      input.focus();
    }
  });
});
