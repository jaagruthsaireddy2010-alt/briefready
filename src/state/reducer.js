import { rankQuestions } from '../../shared/rank.js';
import { TOPIC_MAP } from '../../shared/topics.js';

// Central app state using React useReducer (no Redux, no router).

export const INITIAL_STATE = {
  step: 1, // 1 = Paste, 2 = Review, 3 = Send
  sendTab: 'brief', // "brief" | "checklist" | "questions"
  requestText: '',
  analyzedText: '',
  replies: [],
  points: [],
  rejected: [],
  projectType: '',
  detectedLanguage: '',
  mode: '', // "ai" | "basic" | ""
  provider: '',
  checkedBy: '',
  notes: [],
  filter: 'all', // "all" | "confirmed" | "unclear" | "missing"
  selectedPointId: null,
  mobileReviewTab: 'points', // "points" | "original"
  loading: false,
  error: null,
  toast: null,
  hasUserEdits: false,
  history: [], // snapshots of points for Undo
  questionOrder: [], // ordered IDs of unclear/missing points
  selectedQuestionIds: [], // ticked question IDs to copy/send
  checkedChecklistIds: [], // ticked items in Deliverables Checklist
  customBriefText: null, // null = synced from points; string = user-edited brief text
};

// Keeps question order and checked selections in sync when points change.
function syncQuestions(points, prevOrder = [], prevSelected = null) {
  const ranked = rankQuestions(points).all;
  const rankedIds = ranked.map((q) => q.id);
  const validSet = new Set(rankedIds);

  // Keep user's manual order for existing questions, append new ones in ranked order
  const keptOrder = prevOrder.filter((id) => validSet.has(id));
  const keptSet = new Set(keptOrder);
  const nextOrder = [...keptOrder];
  for (const id of rankedIds) {
    if (!keptSet.has(id)) nextOrder.push(id);
  }

  let nextSelected;
  if (prevSelected === null) {
    // First run: tick top 5 ("Ask these now") so client is not overwhelmed (fixes W4)
    nextSelected = nextOrder.slice(0, 5);
  } else {
    nextSelected = prevSelected.filter((id) => validSet.has(id));
    for (const id of rankedIds) {
      if (!keptSet.has(id) && nextSelected.length < 5) {
        nextSelected.push(id);
      }
    }
  }

  return { questionOrder: nextOrder, selectedQuestionIds: nextSelected };
}

function pushUndo(state, nextPoints, toastMessage = null) {
  const snapshot = {
    points: state.points,
    questionOrder: state.questionOrder,
    selectedQuestionIds: state.selectedQuestionIds,
  };
  const nextHistory = [...state.history.slice(-19), snapshot];
  const synced = syncQuestions(
    nextPoints,
    state.questionOrder,
    state.selectedQuestionIds
  );

  return {
    ...state,
    points: nextPoints,
    hasUserEdits: true,
    history: nextHistory,
    questionOrder: synced.questionOrder,
    selectedQuestionIds: synced.selectedQuestionIds,
    toast: toastMessage ?? state.toast,
  };
}

export function appReducer(state, action) {
  switch (action.type) {
    case 'SET_REQUEST_TEXT':
      return { ...state, requestText: action.text, error: null };

    case 'SET_STEP':
      return { ...state, step: action.step };

    case 'SET_SEND_TAB':
      return { ...state, sendTab: action.tab };

    case 'ANALYZE_START':
      return { ...state, loading: true, error: null };

    case 'ANALYZE_SUCCESS': {
      const nextPoints = action.result.points || [];
      const synced = syncQuestions(nextPoints, [], null);
      return {
        ...state,
        loading: false,
        error: null,
        step: 2,
        sendTab: 'brief',
        analyzedText: action.analyzedText,
        replies: [],
        points: nextPoints,
        rejected: action.result.rejected || [],
        projectType: action.result.projectType || '',
        detectedLanguage: action.result.detectedLanguage || '',
        mode: action.result.mode || 'ai',
        provider: action.result.provider || '',
        checkedBy: action.result.checkedBy || '',
        notes: action.result.notes || [],
        filter: 'all',
        selectedPointId: null,
        mobileReviewTab: 'points',
        hasUserEdits: false,
        history: [],
        questionOrder: synced.questionOrder,
        selectedQuestionIds: synced.selectedQuestionIds,
        checkedChecklistIds: [],
        customBriefText: null,
        toast:
          action.toast ||
          'Request analysed and checked against the client’s words.',
      };
    }

    case 'ANALYZE_ERROR':
      return {
        ...state,
        loading: false,
        error: {
          code: action.code || 'ERROR',
          message: action.message || 'Something went wrong. Please try again.',
        },
      };

    case 'CLEAR_ERROR':
      return { ...state, error: null };

    case 'SET_FILTER':
      return { ...state, filter: action.filter };

    case 'SELECT_POINT':
      return { ...state, selectedPointId: action.pointId };

    case 'SET_MOBILE_REVIEW_TAB':
      return { ...state, mobileReviewTab: action.tab };

    case 'EDIT_POINT': {
      const cleanStatement = (action.statement || '').trim();
      if (!cleanStatement) return state;
      const nextPoints = state.points.map((p) => {
        if (p.id !== action.pointId) return p;
        return {
          ...p,
          statement: cleanStatement,
          question:
            typeof action.question === 'string'
              ? action.question.trim()
              : p.question,
          edited: true,
          checks: [
            ...(p.checks || []),
            'Edited by you (no longer the client’s exact wording)',
          ],
        };
      });
      return pushUndo(state, nextPoints, 'Point updated (marked Edited by you).');
    }

    case 'APPROVE_POINT': {
      const nextPoints = state.points.map((p) => {
        if (p.id !== action.pointId) return p;
        return {
          ...p,
          status: 'confirmed',
          approvedByUser: true,
          isConflict: false,
          question: '',
          checks: [
            ...(p.checks || []),
            'Approved by you (client has not confirmed)',
          ],
        };
      });
      return pushUndo(
        state,
        nextPoints,
        'Point marked Approved by you (not client-confirmed).'
      );
    }

    case 'TOGGLE_NOT_APPLICABLE': {
      const nextPoints = state.points.map((p) => {
        if (p.id !== action.pointId) return p;
        const topicInfo = TOPIC_MAP[p.topic];
        if (p.status === 'not_applicable') {
          // Switch back on (fixes W3)
          const hasQuotes = Array.isArray(p.evidence) && p.evidence.length > 0;
          return {
            ...p,
            status: hasQuotes ? 'unclear' : 'missing',
            blocks: topicInfo?.defaultBlocks || 'delivery',
            question: p.question || topicInfo?.defaultQuestion || '',
            checks: [...(p.checks || []), 'Switched back on by you'],
          };
        }
        return {
          ...p,
          status: 'not_applicable',
          blocks: 'none',
          reason: p.reason || 'Marked not applicable by you.',
          checks: [...(p.checks || []), 'Marked not applicable by you'],
        };
      });
      return pushUndo(state, nextPoints, 'Topic applicability updated.');
    }

    case 'DELETE_POINT': {
      const nextPoints = state.points.filter((p) => p.id !== action.pointId);
      const nextState = pushUndo(state, nextPoints, 'Point deleted. Use Undo to restore.');
      return {
        ...nextState,
        selectedPointId:
          state.selectedPointId === action.pointId ? null : state.selectedPointId,
      };
    }

    case 'ADD_USER_POINT': {
      const cleanStatement = (action.statement || '').trim();
      if (!cleanStatement) return state;
      const topicInfo = TOPIC_MAP[action.topic];
      const newPoint = {
        id: `user-pt-${Date.now()}`,
        topic: action.topic || 'deliverables',
        kind: action.kind || 'deliverable',
        statement: cleanStatement,
        status: action.status === 'unclear' ? 'unclear' : 'confirmed',
        evidence: [],
        reason:
          action.status === 'unclear'
            ? 'Added by you as an item to clarify with the client.'
            : '',
        question:
          action.status === 'unclear'
            ? (action.question || '').trim() ||
              topicInfo?.defaultQuestion ||
              `Could you confirm: "${cleanStatement}"?`
            : '',
        blocks: topicInfo?.defaultBlocks || 'scope',
        origin: 'user',
        edited: false,
        checks: ['Added manually by you'],
      };
      return pushUndo(
        state,
        [newPoint, ...state.points],
        'Your point was added (marked added by me).'
      );
    }

    case 'UNDO': {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        ...state,
        points: previous.points,
        questionOrder: previous.questionOrder,
        selectedQuestionIds: previous.selectedQuestionIds,
        history: state.history.slice(0, -1),
        toast: 'Last change undone.',
      };
    }

    case 'TOGGLE_QUESTION_SELECT': {
      const exists = state.selectedQuestionIds.includes(action.pointId);
      const nextSelected = exists
        ? state.selectedQuestionIds.filter((id) => id !== action.pointId)
        : [...state.selectedQuestionIds, action.pointId];
      return { ...state, selectedQuestionIds: nextSelected };
    }

    case 'EDIT_QUESTION_TEXT': {
      const cleanQ = (action.question || '').trim();
      if (!cleanQ) return state;
      const nextPoints = state.points.map((p) =>
        p.id === action.pointId ? { ...p, question: cleanQ } : p
      );
      return pushUndo(state, nextPoints, 'Question updated.');
    }

    case 'MOVE_QUESTION': {
      const idx = state.questionOrder.indexOf(action.pointId);
      const targetIdx = idx + action.direction;
      if (idx === -1 || targetIdx < 0 || targetIdx >= state.questionOrder.length) {
        return state;
      }
      const nextOrder = [...state.questionOrder];
      const [moved] = nextOrder.splice(idx, 1);
      nextOrder.splice(targetIdx, 0, moved);
      return { ...state, questionOrder: nextOrder };
    }

    case 'TOGGLE_CHECKLIST_ITEM': {
      const exists = state.checkedChecklistIds.includes(action.itemId);
      const nextChecked = exists
        ? state.checkedChecklistIds.filter((id) => id !== action.itemId)
        : [...state.checkedChecklistIds, action.itemId];
      return { ...state, checkedChecklistIds: nextChecked };
    }

    case 'SET_CUSTOM_BRIEF':
      return { ...state, customBriefText: action.text };

    case 'SHOW_TOAST':
      return { ...state, toast: action.message };

    case 'CLEAR_TOAST':
      return { ...state, toast: null };

    case 'RESET_ALL':
      return { ...INITIAL_STATE };

    default:
      return state;
  }
}