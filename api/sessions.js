import { ModuleRegistry } from './module-registry.js';
import { TaskRegistry } from './task-registry.js';

// The website's "Session N" labels refer to this order, not to week numbers.
export const sessionOrder = ['wk0', 'wk2', 'wk4', 'wk24', 'wk28'];

// Use the same sessions for the selector and shared links. Fishing Net schedules are separate.
export const previewSessions = [...new Set(Object.values(TaskRegistry)
    .flatMap(task => Object.keys(task.sequences || {}))
    .filter(key => key === 'practice' || /^wk\d+$/.test(key)))]
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

export function resolveSessionKey(label) {
    const normalized = label.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (normalized === 'training') return 'practice';
    const week = normalized.match(/^week(\d+)$/);
    if (week) return `wk${week[1]}`;
    const session = normalized.match(/^session(\d+)$/);
    if (session) return sessionOrder[parseInt(session[1], 10) - 1] || normalized;
    return normalized;
}

function hasSequence(name, session) {
    const keys = Object.keys(TaskRegistry[name].sequences || {});
    return !keys.length || keys.includes(session);
}

export function missingModuleVariants(module, session) {
    return module.elements
        .filter(element => element.type === 'task' && !hasSequence(element.name, session))
        .map(element => element.name);
}

export function canPreview(mode, name, session) {
    if (!previewSessions.includes(session)) return false;
    if (mode === 'module') {
        if (!Object.hasOwn(ModuleRegistry, name)) return false;
        const module = ModuleRegistry[name];
        // Keep the short practice battery separate from the study modules.
        const practice = module.moduleConfig?.session === 'practice';
        return practice === (session === 'practice') && !missingModuleVariants(module, session).length;
    }
    if (!Object.hasOwn(TaskRegistry, name)) return false;
    // Fishing Net's sequences are schedules, independent of the session.
    if (name === 'fishing_net') return true;
    // These tasks use week-specific images without declaring a sequence file.
    if (['PIT', 'pavlovian_lottery', 'control'].includes(name)) return sessionOrder.includes(session);
    return hasSequence(name, session);
}

export function previewTaskConfig(name, session) {
    const config = { session, sequence: session };
    if (session !== 'practice') return config;

    // Reuse unique overrides (e.g. no cues in PILT). Repeated questionnaires need a preceding game.
    const matches = ModuleRegistry.practice.elements
        .filter(element => element.type === 'task' && element.name === name);
    return matches.length === 1 ? { ...matches[0].config, ...config } : config;
}
