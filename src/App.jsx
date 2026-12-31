import React, { useReducer, useCallback } from 'react';
import { appReducer, INITIAL_STATE } from './state/reducer.js';
import { analyzeProjectRequest } from './api/client.js';
import Header from './components/Header.jsx';
import InputPanel from './components/InputPanel.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';
import ReadinessBar from './components/ReadinessBar.jsx';
import SourcePanel from './components/SourcePanel.jsx';
import PointList from './components/PointList.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const hasResults = state.points.length > 0;

  const runAnalysis = useCallback(async (rawText) => {
    const text = typeof rawText === 'string' ? rawText : '';
    const trimmed = text.trim();

    if (trimmed.length === 0) {
      dispatch({
        type: 'ANALYZE_ERROR',
        code: 'EMPTY_INPUT',
        message: 'Please paste a client project request first.',
      });
      return;
    }

    if (trimmed.length < 15) {
      dispatch({
        type: 'ANALYZE_ERROR',
        code: 'TOO_SHORT',
        message:
          'Your request is too short (under 15 characters). Please paste a little more detail.',
      });
      return;
    }

    if (text.length > 6000) {
      dispatch({
        type: 'ANALYZE_ERROR',
        code: 'TOO_LONG',
        message:
          'Your request is over 6,000 characters. Please shorten it and try again.',
      });
      return;
    }

    dispatch({ type: 'ANALYZE_START' });

    try {
      const result = await analyzeProjectRequest(text);
      dispatch({
        type: 'ANALYZE_SUCCESS',
        analyzedText: text,
        result,
      });
    } catch (err) {
      dispatch({
        type: 'ANALYZE_ERROR',
        code: err?.code || 'ERROR',
        message:
          err?.message ||
          'Something went wrong while analysing the request. Please try again.',
      });
    }
  }, []);

  function handleRunExample(exampleText) {
    dispatch({ type: 'SET_REQUEST_TEXT', text: exampleText });
    runAnalysis(exampleText);
  }

  function handleSelectPoint(pointId) {
    dispatch({ type: 'SELECT_POINT', pointId });
  }

  const isNotProjectRequest =
    state.projectType.toLowerCase().includes('not a project request') ||
    (hasResults &&
      state.points.every(
        (p) => p.status === 'missing' || p.status === 'not_applicable'
      ));

  return (
    <div className="app-shell">
      <Header
        currentStep={state.step}
        hasResults={hasResults}
        onStepChange={(step) => dispatch({ type: 'SET_STEP', step })}
      />

      <main className="container main-content">
        <ErrorBanner
          error={state.error}
          onRetry={() => runAnalysis(state.requestText)}
          onDismiss={() => dispatch({ type: 'CLEAR_ERROR' })}
        />

        {state.loading && (
          <section
            className="card loading-card"
            aria-live="polite"
            aria-busy="true"
          >
            <p className="loading-title">Checking every quote...</p>
            <p className="muted-text">
              Extracting requirements and verifying each quote against the
              client&apos;s exact words.
            </p>
            <div className="skeleton-line skeleton-lg" />
            <div className="skeleton-line skeleton-md" />
            <div className="skeleton-line skeleton-sm" />
          </section>
        )}

        {state.step === 1 && !state.loading && (
          <InputPanel
            value={state.requestText}
            loading={state.loading}
            onChange={(text) => dispatch({ type: 'SET_REQUEST_TEXT', text })}
            onAnalyze={runAnalysis}
            onRunExample={handleRunExample}
            onRedactNotice={(message) =>
              dispatch({ type: 'SHOW_TOAST', message })
            }
          />
        )}

        {state.step === 2 && !state.loading && hasResults && (
          <div className="review-stage">
            <ReadinessBar
              points={state.points}
              projectType={state.projectType}
              detectedLanguage={state.detectedLanguage}
              mode={state.mode}
              provider={state.provider}
              checkedBy={state.checkedBy}
              notes={state.notes}
            />

            {state.mode === 'basic' && (
              <div className="warning-banner" role="status">
                Basic mode: AI is unavailable, please check every point.
              </div>
            )}

            {isNotProjectRequest && (
              <div className="info-banner" role="status">
                This text does not look like a project request, so BriefReady
                did not invent any confirmed requirements. Try pasting a client
                brief or email.
              </div>
            )}

            <div className="mobile-review-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={state.mobileReviewTab === 'points'}
                className={`tab-btn ${state.mobileReviewTab === 'points' ? 'tab-btn-active' : ''}`}
                onClick={() =>
                  dispatch({ type: 'SET_MOBILE_REVIEW_TAB', tab: 'points' })
                }
              >
                Points ({state.points.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.mobileReviewTab === 'original'}
                className={`tab-btn ${state.mobileReviewTab === 'original' ? 'tab-btn-active' : ''}`}
                onClick={() =>
                  dispatch({ type: 'SET_MOBILE_REVIEW_TAB', tab: 'original' })
                }
              >
                Original
              </button>
            </div>

            <div className="review-grid">
              <div
                className={`review-col-left ${state.mobileReviewTab === 'original' ? 'mobile-show' : 'mobile-hide'}`}
              >
                <SourcePanel
                  requestText={state.analyzedText}
                  onBackToPoints={() =>
                    dispatch({ type: 'SET_MOBILE_REVIEW_TAB', tab: 'points' })
                  }
                />
              </div>

              <div
                className={`review-col-right ${state.mobileReviewTab === 'points' ? 'mobile-show' : 'mobile-hide'}`}
              >
                <PointList
                  points={state.points}
                  rejected={state.rejected}
                  filter={state.filter}
                  selectedPointId={state.selectedPointId}
                  onFilterChange={(filter) =>
                    dispatch({ type: 'SET_FILTER', filter })
                  }
                  onSelectPoint={handleSelectPoint}
                />
              </div>
            </div>

            <div className="stage-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => dispatch({ type: 'SET_STEP', step: 1 })}
              >
                Edit pasted text
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => dispatch({ type: 'SET_STEP', step: 3 })}
              >
                Continue to Send &rarr;
              </button>
            </div>
          </div>
        )}

        {state.step === 3 && !state.loading && hasResults && (
          <section className="card">
            <h2>Step 3: Brief, Checklist, and Questions</h2>
            <p className="muted-text">
              Your verified points are ready. In Phases 5, 6, and 7 we will add
              the editable Brief, Checklist, ranked Client Questions with copy
              buttons, and Reply Merge here.
            </p>
            <div className="stage-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => dispatch({ type: 'SET_STEP', step: 2 })}
              >
                &larr; Back to Review
              </button>
            </div>
          </section>
        )}
      </main>

      <Toast
        message={state.toast}
        onDismiss={() => dispatch({ type: 'CLEAR_TOAST' })}
      />
    </div>
  );
}