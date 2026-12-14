// Adapted from huyslab/relmed_task_battery#60 for CoMPACT's experiment entry point.
import { ModuleRegistry } from '@api/module-registry.js';
import { TaskRegistry } from '@api/task-registry.js';
import { canPreview, previewSessions, sessionOrder } from '@api/sessions.js';

const el = id => document.getElementById(id);
const form = el('selector');
const fields = form.elements;
const storageKey = 'compact_task_selector';
const registries = { module: ModuleRegistry, task: TaskRegistry };

function sessionLabel(key) {
    if (key === 'practice') return 'Practice';
    const ordinal = sessionOrder.indexOf(key) + 1;
    return ordinal === 1 || ordinal === 2 ? `Session ${ordinal} (${key})` : `Week ${key.slice(2)}`;
}

for (const key of previewSessions) {
    fields.session.add(new Option(sessionLabel(key), key));
}
fields.session.value = 'wk0';

if (TaskRegistry.fishing_net) {
    const { sequences, defaultConfig } = TaskRegistry.fishing_net;
    for (const key of Object.keys(sequences)) fields.sequence.add(new Option(key, key));
    fields.sequence.add(new Option('By participant', 'participant_random'));
    fields.sequence.value = defaultConfig.sequence;
    fields.stimulus_set.value = defaultConfig.stimulus_set;
}

// Keep the same radio nodes when changing selection so keyboard focus is preserved.
for (const [mode, registry] of Object.entries(registries)) {
    const group = el(mode + 's');
    for (const [key, entry] of Object.entries(registry)) {
        const option = el('option').content.cloneNode(true);
        const radio = option.querySelector('input');
        radio.name = mode;
        radio.value = key;
        option.querySelector('strong').textContent = entry.name;
        option.querySelector('code').textContent = key;
        group.append(option);
    }
}
fields.module.value = 'pilt_to_test';
fields.task.value = 'PILT';

// Remember choices for this tab so testers can return to the same preview.
try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '{}');
    for (const name of ['mode', 'module', 'task', 'context', 'runMode', 'session', 'sequence', 'stimulus_set']) {
        const options = form.querySelectorAll(`input[name="${name}"], select[name="${name}"] option`);
        if ([...options].some(option => option.value === saved[name])) fields[name].value = saved[name];
    }
    if (typeof saved.participantId === 'string') fields.participantId.value = saved.participantId;
    fields.newTab.checked = saved.newTab === 'on';
} catch {
    // Storage may be unavailable in a private browser.
}

function renderOptions(mode, session) {
    const group = el(mode + 's');
    el('modules').hidden = mode !== 'module';
    el('tasks').hidden = mode !== 'task';
    for (const radio of group.elements) {
        const entry = registries[mode][radio.value];
        radio.disabled = !canPreview(mode, radio.value, session);
        const note = radio.closest('label').querySelector('small');
        if (radio.disabled) {
            radio.checked = false;
            note.textContent = radio.value === 'practice' ? 'Select Practice under Session' : `Unavailable for ${sessionLabel(session)}`;
        } else {
            note.textContent = mode === 'module' ? `${entry.elements.length} steps` : '';
        }
    }
    const available = [...group.elements].filter(radio => !radio.disabled);
    if (available.length && !available.some(radio => radio.checked)) available[0].checked = true;
    el('count').textContent = `${available.length} of ${group.elements.length} available`;
}

function stepLabel(element) {
    if (element.type === 'instructions') {
        const messages = {
            start_message: 'Welcome',
            end_message: 'Closing message',
            break_message: 'Break (press C to continue)',
            before_robot_gng: 'Robot Factory introduction'
        };
        return messages[element.config.text] || element.config.text.replaceAll('_', ' ');
    }
    const name = TaskRegistry[element.name].name;
    return element.name === 'acceptability_judgment' ? `${name} (${element.config.task_name})` : name;
}

function renderPreview(mode, key) {
    const entry = registries[mode][key];
    el('title').textContent = entry?.name || 'Choose another session';
    el('subtitle').textContent = [
        sessionLabel(fields.session.value),
        fields.context.value === 'relmed' ? 'CoMPACT' : 'Prolific',
        fields.runMode.value === 'simulate' ? 'Simulation' : 'Regular'
    ].join(' · ');
    el('steps').replaceChildren();
    el('description').textContent = entry?.description || '';
    el('variants').textContent = '';
    if (entry && mode === 'module') {
        for (const element of entry.elements) {
            const step = document.createElement('li');
            step.textContent = stepLabel(element);
            if (element.type === 'instructions') step.className = 'message';
            el('steps').append(step);
        }
    } else if (entry && key !== 'fishing_net') {
        const variants = previewSessions.filter(session => canPreview(mode, key, session));
        el('variants').textContent = entry.sequences || variants.length !== previewSessions.length
            ? `Available variants · ${variants.join(', ')}`
            : 'Same task across sessions';
    }
    el('fishingSettings').hidden = key !== 'fishing_net';
}

function updateLink() {
    const participantId = fields.participantId.value.trim();
    const mode = fields.mode.value;
    const key = fields[mode].value;
    const simulate = fields.runMode.value === 'simulate';
    const valid = /^[a-zA-Z0-9_-]+$/.test(participantId);
    el('errorMessage').textContent = valid ? '' : 'Enter a participant ID using letters, numbers, hyphens or underscores.';
    fields.participantId.setAttribute('aria-invalid', String(!valid));
    el('startButton').disabled = el('copyButton').disabled = !valid || !key;
    el('startButton').textContent = simulate ? 'Start simulation' : 'Start';
    el('copyButton').textContent = 'Copy';

    const url = new URL('experiment.html', location.href);
    url.searchParams.set('preview', '1');
    url.searchParams.set('participant_id', participantId);
    url.searchParams.set('context', fields.context.value);
    url.searchParams.set('session', fields.session.value);
    url.searchParams.set(mode, key);
    if (simulate) url.searchParams.set('simulate', '1');
    if (key === 'fishing_net') {
        url.searchParams.set('sequence', fields.sequence.value);
        url.searchParams.set('stimulus_set', fields.stimulus_set.value);
    }
    el('url').value = valid && key ? url.href : '';
    try {
        sessionStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(new FormData(form))));
    } catch {
        // The selector works without storage.
    }
}

function render() {
    const mode = fields.mode.value;
    renderOptions(mode, fields.session.value);
    renderPreview(mode, fields[mode].value);
    updateLink();
}

form.addEventListener('change', render);
fields.participantId.addEventListener('input', updateLink);
el('copyButton').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(el('url').value);
        el('copyButton').textContent = 'Copied';
    } catch {
        // The clipboard API is unavailable on insecure origins, including LAN test servers.
        el('url').select();
        el('copyButton').textContent = 'Copy manually';
    }
    setTimeout(() => { el('copyButton').textContent = 'Copy'; }, 1800);
});
form.addEventListener('submit', event => {
    event.preventDefault();
    if (!el('url').value) return;
    if (fields.newTab.checked) window.open(el('url').value, '_blank', 'noopener');
    else location.assign(el('url').value);
});

render();
