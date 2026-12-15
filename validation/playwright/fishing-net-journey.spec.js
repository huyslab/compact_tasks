import { test } from '@playwright/test';
import { defineTaskJourneyTest } from './support/journey-check.js';
import { TASKS } from './support/task-config.js';

test.setTimeout(180000);
defineTaskJourneyTest('fishing-net', TASKS.fishing_net);
