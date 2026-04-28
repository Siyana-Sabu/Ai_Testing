# AI-Powered Web Automation Tool (POC)

## 🚀 Overview
This project is a **Proof of Concept (POC)** designed to revolutionize web automation testing by leveraging Artificial Intelligence (Ollama/Llama3). It aims to bridge the gap between natural language requirements and executable browser tests, with a focus on **self-healing** and **AI-driven validation**.

---

## 🛠️ How It Works
The platform follows a three-stage intelligent workflow:

1.  **AI Planning (Natural Language to Scenarios)**:
    - Users provide a high-level test scenario in plain English (e.g., "Test the login functionality").
    - The AI analyzes the intent and generates structured test cases (Positive, Negative, and Edge cases) with granular, actionable steps.
2.  **Autonomous Execution**:
    - The engine translates these steps into browser actions using **Playwright**.
    - For each step, a **Selector Engine** dynamically identifies the best CSS/Playwright selector based on the current live DOM state.
3.  **Self-Healing & AI Verification**:
    - If a selector fails (due to UI changes), the **Self-Healing Engine** captures the current DOM and asks the AI to find the element again.
    - If a verification step is ambiguous, a **Verification Agent** analyzes the page content to confirm if the expected state is reached (e.g., "Is the dashboard actually visible?").

---

## 🌟 How It Helps
- **Zero Maintenance**: Traditional tests break when IDs or classes change. This tool "heals" itself by re-finding elements in real-time.
- **Natural Language Input**: No coding is required to create complex test suites.
- **Transpiring Transparency**: Live logs and real-time status updates provide immediate feedback on what the AI is "thinking" and doing.
- **Professional Reporting**: Generates instant PDF reports and AI-powered executive summaries of the test runs.

---

## ⚙️ Core Functions
- **Plan Mode**: Generate a test strategy without running it. Perfect for reviewing AI-suggested coverage.
- **Run Mode**: Execute the plan across multiple test cases with real-time browser automation.
- **Live Console**: A streaming WebSocket connection shows the internal logs of the AI agents and the browser engine.
- **AI Summary**: Post-execution, the AI analyzes all results to provide a high-level summary, identifying patterns in failures and suggesting improvements.

---

## 🔮 Future Scope
As a POC, this project lays the foundation for several advanced features:
- **Multi-Browser Support**: Expand beyond Chromium to Firefox and WebKit.
- **Parallel Execution**: Run multiple test cases simultaneously to reduce CI/CD time.
- **Visual Regression**: Integrate AI-driven visual comparison to detect pixel-perfect UI regressions.
- **CI/CD Integration**: Headless mode with API endpoints for seamless integration into Jenkins, GitHub Actions, or GitLab.
- **Custom Model Support**: Allow users to swap Llama3 for other models like GPT-4 or Claude via API.

---

> [!IMPORTANT]
> This is a **Proof of Concept**. It is intended to demonstrate the feasibility of AI-managed automation and is currently optimized for local execution.
