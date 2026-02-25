import React from "react";
import App from "./App.jsx";

const WebApp = () => (
  <div className="page">
    <header className="hero">
      <div className="hero-inner">
        <div>
          <p className="eyebrow">Minimal gym tracker</p>
          <h1>Gym Calendar</h1>
          <p className="lead">
            A clean, local-first calendar to mark your training days. No accounts,
            no cloud, just you and your streak.
          </p>
        </div>
        <div className="hero-panel">
          <p className="panel-title">How it works</p>
          <ul className="panel-list">
            <li>Tap any day to toggle a workout.</li>
            <li>Your data stays in your browser.</li>
            <li>Track streaks and monthly totals.</li>
          </ul>
        </div>
      </div>
    </header>

    <main className="content">
      <App />
      <section className="notes">
        <h3>Local storage only</h3>
        <p>
          Clearing browser data will remove your check-ins. If you want cloud
          sync later, we can add it.
        </p>
      </section>
    </main>
  </div>
);

export default WebApp;
