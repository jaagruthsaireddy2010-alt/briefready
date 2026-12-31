import React, {
  useReducer,
  useCallback,
  useState,
  useEffect,
  useRef,
} from 'react';
import { appReducer, INITIAL_STATE } from './state/reducer.js';
import {
  analyzeProjectRequest,
  analyzeClientReply,
} from './api/client.js';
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
import ReplyPanel from './components/ReplyPanel.jsx';
import Toast from './components/Toast.jsx';

const DRAFT_KEY = 'briefready_saved_draft_v1';
const SAVE_ENABLED_KEY = 'briefready_save_enabled_v1';

function hasReadableText(text) {
  return /[\p{L}\p{N}]/u.test(text || '');
}

function safeReadStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors in private browsing
  }
}

export default function App() {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const [sourceScrollTrigger, setSourceScrollTrigger] = useState(0);
  const [pointScrollTrigger, setPointScrollTrigger] = useState(0);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  // Save draft on this device is OFF by default (Section 11)
  const [saveDraftEnabled, setSaveDraftEnabled] = useState(false);
  const [pendingReanalyzeText, setPendingReanalyzeText] = useState(null);

  // Refs block rapid double-clicks before React re-renders
  const analyzeInFlightRef = useRef(false);
  const replyInFlightRef = useRef(false);

  const hasResults = state.points.length > 0;
  const openQuestionsCount = rankQuestions(state.points).all.length;

  // Load saved draft ONLY if the user previously turned the switch ON.
  useEffect(() => {
    const enabled = safeReadStorage(SAVE_ENABLED_KEY) === 'true';
    if (!enabled) return;
    setSaveDraftEnabled(true);
    const raw = safeReadStorage(DRAFT_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      dispatch({ type: 'HYDRATE_DRAFT', draft: parsed });
    } catch {
      safeRemoveStorage(DRAFT_KEY);
    }
  }, []);

  // Persist draft when the switch is ON (wrapped in try/catch).
  useEffect(() => {
    if (!saveDraftEnabled) return;
    const payload = {
      step: state.step,
      sendTab: state.sendTab,
      requestText: state.requestText,
      analyzedText: state.analyzedText,
      replies: state.replies,
      points: state.points,
      rejected: state.rejected,
      projectType: state.projectType,
      detectedLanguage: state.detectedLanguage,
      mode: state.mode,
      provider: state.provider,
      checkedBy: state.checkedBy,
      notes: state.notes,
      hasUserEdits: state.hasUserEdits,
      questionOrder: state.questionOrder,
      selectedQuestionIds: state.selectedQuestionIds,
      checkedChecklistIds: state.checkedChecklistIds,
      customBriefText: state.customBriefText,
    };
    safeWriteStorage(DRAFT_KEY, JSON.stringify(payload));
  }, [
    saveDraftEnabled,
    state.step,
    state.sendTab,
    state.requestText,
    state.analyzedText,
    state.replies,
    state.points,
    state.rejected,
    state.projectType,
    state.detectedLanguage,
    state.mode,
    state.provider,
    state.checkedBy,
    state.notes,
    state.hasUserEdits,
    state.questionOrder,
    state.selectedQuestionIds,
    state.checkedChecklistIds,
    state.customBriefText,
  ]);

  // Listen for browser offline/online events (Section 13)
  useEffect(() => {
    function handleOffline() {
      setIsOffline(true);
    }
    function handleOnline() {
      setIsOffline(false);
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  function handleToggleSaveDraft(e) {
    const nextEnabled = e.target.checked;
    setSaveDraftEnabled(nextEnabled);
    if (nextEnabled) {
      const ok = safeWriteStorage(SAVE_ENABLED_KEY, 'true');
      dispatch({
        type: 'SHOW_TOAST',
        message: ok
          ? 'Draft saving turned on for this device.'
          : 'Your browser blocked local storage, so draft could not be saved.',
      });
    } else {
      safeRemoveStorage(SAVE_ENABLED_KEY);
      safeRemoveStorage(DRAFT_KEY);
      dispatch({
        type: 'SHOW_TOAST',
        message: 'Draft saving turned off and saved data cleared.',
      });
    }
  }

  function handleClearSavedDraft() {
    safeRemoveStorage(DRAFT_KEY);
    safeRemoveStorage(SAVE_ENABLED_KEY);
    setSaveDraftEnabled(false);
    setPendingReanalyzeText(null);
    dispatch({ type: 'RESET_ALL' });
    dispatch({ type: 'SHOW_TOAST', message: 'Draft cleared.' });
  }

  const executeAnalysis = useCallback(async (rawText) => {
    if (analyzeInFlightRef.current) return;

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

    if (!hasReadableText(trimmed)) {
      dispatch({
        type: 'ANALYZE_ERROR',
        code: 'TOO_SHORT',
        message:
          'Please paste a project request with words, not only emojis or symbols.',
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

    analyzeInFlightRef.current = true;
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
    } finally {
      analyzeInFlightRef.current = false;
    }
  }, []);

  // Edge case: ask before discarding user edits or merged replies when re-analysing.
  function requestAnalysis(rawText) {
    const hasUnsavedWork =
      hasResults && (state.hasUserEdits || state.replies.length > 0);
    if (hasUnsavedWork) {
      setPendingReanalyzeText(rawText);
      return;
    }
    executeAnalysis(rawText);
  }

  function handleRunExample(exampleText) {
    dispatch({ type: 'SET_REQUEST_TEXT', text: exampleText });
    requestAnalysis(exampleText);
  }

  async function handleAnalyzeReply(replyText) {
    if (replyInFlightRef.current) return;
    const trimmed = (replyText || '').trim();
    if (!trimmed || !hasReadableText(trimmed)) {
      dispatch({
        type: 'REPLY_ERROR',
        message: 'Please paste the client reply with words, not only emojis.',
      });
      return;
    }

    replyInFlightRef.current = true;
    dispatch({ type: 'REPLY_START' });
    const nextReplyNumber = state.replies.length + 1;

    try {
      const res = await analyzeClientReply({
        originalText: state.analyzedText,
        replyText,
        replyNumber: nextReplyNumber,
        points: state.points,
      });

      if (!Array.isArray(res.changes) || res.changes.length === 0) {
        dispatch({ type: 'REPLY_NO_CHANGES' });
      } else {
        dispatch({
          type: 'REPLY_PREVIEW',
          replyText,
          replyNumber: nextReplyNumber,
          changes: res.changes,
        });
      }
    } catch (err) {
      dispatch({
        type: 'REPLY_ERROR',
        message:
          err?.message ||
          'AI could not check the reply right now. Your current points are safe.',
      });
    } finally {
      replyInFlightRef.current = false;
    }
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
      <a href="#main-content" className="skip-link no-print">
        Skip to main content
      </a>

      <div className="no-print">
        <Header
          currentStep={state.step}
          hasResults={hasResults}
          onStepChange={(step) => dispatch({ type: 'SET_STEP', step })}
        />
      </div>

      <div className="draft-bar no-print">
        <div className="container draft-bar-inner">
          <label className="draft-switch-label">
            <input
              type="checkbox"
              checked={saveDraftEnabled}
              onChange={handleToggleSaveDraft}
            />
            <span>Save draft on this device</span>
          </label>

          {(saveDraftEnabled || hasResults || state.requestText.length > 0) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleClearSavedDraft}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <main id="main-content" className="container main-content">
        {isOffline && (
          <div className="warning-banner no-print" role="alert">
            You are offline. You can still edit and copy your current brief,
            but analysing a new request needs an internet connection.
          </div>
        )}

        {pendingReanalyzeText !== null && (
          <div className="confirm-banner no-print" role="alertdialog" aria-labelledby="discard-title">
            <div>
              <strong id="discard-title">Discard your current edits?</strong>
              <p className="muted-text">
                You have edited points or merged client replies. Analysing new
                text will replace your current brief.
              </p>
            </div>
            <div className="inline-edit-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const nextText = pendingReanalyzeText;
                  setPendingReanalyzeText(null);
                  executeAnalysis(nextText);
                }}
              >
                Discard edits and analyse
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPendingReanalyzeText(null)}
              >
                Keep my edits
              </button>
            </div>
          </div>
        )}

        <div className="no-print">
          <ErrorBanner
            error={state.error}
            onRetry={() => executeAnalysis(state.requestText)}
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
            onAnalyze={requestAnalysis}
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

            {state.mode === 'basic' && (
              <div className="warning-banner no-print" role="status">
                Basic mode: AI is unavailable, please check every point.
              </div>
            )}

            <div
              className="send-tabs no-print"
              role="tablist"
              aria-label="Output views"
            >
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

            <ReplyPanel
              replyLoading={state.replyLoading}
              replyError={state.replyError}
              pendingReply={state.pendingReply}
              lastMergeSummary={state.lastMergeSummary}
              canUndo={state.history.length > 0}
              onAnalyzeReply={handleAnalyzeReply}
              onApplyReply={(selectedChanges) =>
                dispatch({ type: 'APPLY_REPLY_CHANGES', selectedChanges })
              }
              onCancelPreview={() =>
                dispatch({ type: 'CANCEL_REPLY_PREVIEW' })
              }
              onUndo={() => dispatch({ type: 'UNDO' })}
              onGoToReview={() => dispatch({ type: 'SET_STEP', step: 2 })}
            />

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