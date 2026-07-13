import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Ephemeral, app-wide UI state that is awkward to thread through props. */
interface UiState {
  isMobileNavOpen: boolean;
  isFilterDrawerOpen: boolean;
  /** Set by the router's error boundary so the shell can render a recovery banner. */
  lastError: string | null;
}

const initialState: UiState = {
  isMobileNavOpen: false,
  isFilterDrawerOpen: false,
  lastError: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleMobileNav(state, action: PayloadAction<boolean | undefined>) {
      state.isMobileNavOpen = action.payload ?? !state.isMobileNavOpen;
    },
    toggleFilterDrawer(state, action: PayloadAction<boolean | undefined>) {
      state.isFilterDrawerOpen = action.payload ?? !state.isFilterDrawerOpen;
    },
    setLastError(state, action: PayloadAction<string | null>) {
      state.lastError = action.payload;
    },
  },
});

export const { toggleMobileNav, toggleFilterDrawer, setLastError } = uiSlice.actions;
export default uiSlice.reducer;
