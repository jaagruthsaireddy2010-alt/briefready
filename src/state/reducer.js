// Central app state using React useReducer (no Redux, no router).

export const INITIAL_STATE = {
    step: 1, // 1 = Paste, 2 = Review, 3 = Send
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
    error: null, // { code, message } | null
    toast: null, // string | null
    hasUserEdits: false,
    history: [], // snapshots of points for Undo
  };
  
  export function appReducer(state, action) {
    switch (action.type) {
      case 'SET_REQUEST_TEXT':
        return {
          ...state,
          requestText: action.text,
          error: null,
        };
  
      case 'SET_STEP':
        return {
          ...state,
          step: action.step,
        };
  
      case 'ANALYZE_START':
        return {
          ...state,
          loading: true,
          error: null,
        };
  
      case 'ANALYZE_SUCCESS':
        return {
          ...state,
          loading: false,
          error: null,
          step: 2,
          analyzedText: action.analyzedText,
          replies: [],
          points: action.result.points || [],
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
          toast: 'Request analysed and checked against the client’s words.',
        };
  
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
        return {
          ...state,
          error: null,
        };
  
      case 'SET_FILTER':
        return {
          ...state,
          filter: action.filter,
        };
  
      case 'SELECT_POINT':
        return {
          ...state,
          selectedPointId: action.pointId,
        };
  
      case 'SET_MOBILE_REVIEW_TAB':
        return {
          ...state,
          mobileReviewTab: action.tab,
        };
  
      case 'SHOW_TOAST':
        return {
          ...state,
          toast: action.message,
        };
  
      case 'CLEAR_TOAST':
        return {
          ...state,
          toast: null,
        };
  
      case 'RESET_ALL':
        return {
          ...INITIAL_STATE,
        };
  
      default:
        return state;
    }
  }