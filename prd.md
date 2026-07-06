# Product Requirement Document (PRD): Water Drink Reminder Assistant

## 1. Problem Statement
Nowadays, many people forget to drink water when they are working, especially when sitting in front of a laptop or desktop for long hours. This leads to dehydration, fatigue, and decreased productivity.

## 2. Product Overview
A cross-platform desktop application (supporting Windows and macOS) that runs in the background. Every 40 minutes, an animated waiter character carrying a water emoji slides/fades into view at the bottom-right corner of the screen to remind the user to stay hydrated.

## 3. Key Features
*   **Cross-Platform Support**: Runs on both Windows and macOS (Desktop App).
*   **Animated Waiter Reminder**: Slides/fades into view at the bottom-right corner of the screen. Supports custom animated/AI-generated waiter images.
*   **Time Interval**:
    *   Default timer: **40 minutes**.
    *   Snooze timer: **5 minutes**.
*   **Action Controls**:
    *   **Completed Button**: Clicked when the user drinks water. Resets the timer back to 40 minutes and hides the waiter.
    *   **Snooze Button**: Clicked to delay the reminder. Hides the waiter and triggers it again in 5 minutes.
*   **Background Operation**: Runs quietly in the system tray / menu bar when not active.
