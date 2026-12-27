import { defineAppUpdateTask } from "@/services/app-update";

defineAppUpdateTask();

// The router loads after the task is defined.
require("expo-router/entry");
