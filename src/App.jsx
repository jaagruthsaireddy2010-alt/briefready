import React, { useReducer, useCallback, useState } from 'react';
import { appReducer, INITIAL_STATE } from './state/reducer.js';
import { analyzeProjectRequest } from './api/client.js';
import { rankQuestions } from '../shared/rank.js';
import Header from './components/Header.jsx';
import InputPanel from './components/InputPanel.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';
import ReadinessBar from './components/ReadinessBar.jsx';
import SourcePanel from './components/SourcePanel.jsx';
import PointList from './components/PointList.jsx';
import BriefEditor from './components/BriefEditor.jsx';
import Checklist from './components/Checklist.jsx';
import QuestionList from './components/QuestionList.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const [sourceScrollTrigger, setSourceScrollTrigger] = useState(0);
  const [pointScrollTrigger, setPointScrollTrigger] = useState(0);
  const hasResults = state.points.length > 0;
  const openQuestionsCount = rankQuestions(state.points).all.length;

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
    setSourceScrollTrigger((n) => n + 1);

    const chosen = state.points.find((p) => p.id === pointId);
    const hasQuotes = Boolean(
      chosen && Array.isArray(chosen.evidence) && chosen.evidence.length > 0
    );

    if (
      hasQuotes &&
      typeof window !== 'undefined' &&
      window.innerWidth <= 820
    ) {
      dispatch({ type: 'SET_MOBILE_REVIEW_TAB', tab: 'original' });
    }
  }

  function handleSelectPointFromSource(pointId) {
    const target = state.points.find((p) => p.id === pointId);
    if (target && state.filter !== 'all' && target.status !== state.filter) {
      dispatch({ type: 'SET_FILTER', filter: 'all' });
    }

    dispatch({ type: 'SELECT_POINT', pointId });
    setPointScrollTrigger((n) => n + 1);

    if (typeof window !== 'undefined' && window.innerWidth <= 820) {
      dispatch({ type: 'SET_MOBILE_REVIEW_TAB', tab: 'points' });
    }
  }

  const isNotProjectRequest =
    state.projectType.toLowerCase().includes('not a project request') ||
    (hasResults &&
      state.points.every(
        (p) => p.status === 'missing' || p.status === 'not_applicable'
      ));

  return (
    <div className="app-shell">
      <div className="no-print">
        <Header
          currentStep={state.step}
          hasResults={hasResults}
          onStepChange={(step) => dispatch({ type: 'SET_STEP', step })}
        />
      </div>

      <main className="container main-content">
        <div className="no-print">
          <ErrorBanner
            error={state.error}
            onRetry={() => runAnalysis(state.requestText)}
            onDismiss={() => dispatch({ type: 'CLEAR_ERROR' })}
          />
        </div>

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
                  replies={state.replies}
                  points={state.points}
                  selectedPointId={state.selectedPointId}
                  scrollTrigger={sourceScrollTrigger}
                  onSelectPointFromSource={handleSelectPointFromSource}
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
                  pointScrollTrigger={pointScrollTrigger}
                  canUndo={state.history.length > 0}
                  onFilterChange={(filter) =>
                    dispatch({ type: 'SET_FILTER', filter })
                  }
                  onSelectPoint={handleSelectPoint}
                  onEditPoint={(pointId, statement, question) =>
                    dispatch({ type: 'EDIT_POINT', pointId, statement, question })
                  }
                  onApprovePoint={(pointId) =>
                    dispatch({ type: 'APPROVE_POINT', pointId })
                  }
                  onToggleNA={(pointId) =>
                    dispatch({ type: 'TOGGLE_NOT_APPLICABLE', pointId })
                  }
                  onDeletePoint={(pointId) =>
                    dispatch({ type: 'DELETE_POINT', pointId })
                  }
                  onAddPoint={(payload) =>
                    dispatch({ type: 'ADD_USER_POINT', ...payload })
                  }
                  onUndo={() => dispatch({ type: 'UNDO' })}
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
          <div className="send-stage">
            <div className="no-print">
              <ReadinessBar
                points={state.points}
                projectType={state.projectType}
                detectedLanguage={state.detectedLanguage}
                mode={state.mode}
                provider={state.provider}
                checkedBy={state.checkedBy}
                notes={state.notes}
              />
            </div>

            <div className="send-tabs no-print" role="tablist" aria-label="Output views">
              <button
                type="button"
                role="tab"
                aria-selected={state.sendTab === 'brief'}
                className={`tab-btn ${state.sendTab === 'brief' ? 'tab-btn-active' : ''}`}
                onClick={() => dispatch({ type: 'SET_SEND_TAB', tab: 'brief' })}
              >
                Brief
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.sendTab === 'checklist'}
                className={`tab-btn ${state.sendTab === 'checklist' ? 'tab-btn-active' : ''}`}
                onClick={() =>
                  dispatch({ type: 'SET_SEND_TAB', tab: 'checklist' })
                }
              >
                Checklist
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.sendTab === 'questions'}
                className={`tab-btn ${state.sendTab === 'questions' ? 'tab-btn-active' : ''}`}
                onClick={() =>
                  dispatch({ type: 'SET_SEND_TAB', tab: 'questions' })
                }
              >
                Questions ({openQuestionsCount})
              </button>
            </div>

            {state.sendTab === 'brief' && (
              <BriefEditor
                points={state.points}
                projectType={state.projectType}
                customBriefText={state.customBriefText}
                onSetCustomBrief={(text) =>
                  dispatch({ type: 'SET_CUSTOM_BRIEF', text })
                }
                onNotify={(message) =>
                  dispatch({ type: 'SHOW_TOAST', message })
                }
              />
            )}

            {state.sendTab === 'checklist' && (
              <Checklist
                points={state.points}
                checkedIds={state.checkedChecklistIds}
                onToggleItem={(itemId) =>
                  dispatch({ type: 'TOGGLE_CHECKLIST_ITEM', itemId })
                }
              />
            )}

            {state.sendTab === 'questions' && (
              <QuestionList
                points={state.points}
                projectType={state.projectType}
                questionOrder={state.questionOrder}
                selectedQuestionIds={state.selectedQuestionIds}
                onToggleSelect={(pointId) =>
                  dispatch({ type: 'TOGGLE_QUESTION_SELECT', pointId })
                }
                onEditQuestion={(pointId, question) =>
                  dispatch({ type: 'EDIT_QUESTION_TEXT', pointId, question })
                }
                onMoveQuestion={(pointId, direction) =>
                  dispatch({ type: 'MOVE_QUESTION', pointId, direction })
                }
                onNotify={(message) =>
                  dispatch({ type: 'SHOW_TOAST', message })
                }
              />
            )}

            <div className="stage-actions no-print">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => dispatch({ type: 'SET_STEP', step: 2 })}
              >
                &larr; Back to Review
              </button>
              {state.history.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => dispatch({ type: 'UNDO' })}
                >
                  Undo last edit
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      <div className="no-print">
        <Toast
          message={state.toast}
          onDismiss={() => dispatch({ type: 'CLEAR_TOAST' })}
        />
      </div>
    </div>
  );
}