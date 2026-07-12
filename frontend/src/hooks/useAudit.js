import { useSelector, useDispatch } from 'react-redux';
import {
  setDataSource,
  setDatasetId,
  setTransactions,
  setSelectedModel,
  updateModelParams,
  toggleFeature,
  setActiveTab,
  setIsExpertMode,
  addSimulationData,
  resetSimulation,
  clearError,
  runAnalysis,
  fetchDemoData,
  runModelComparison,
  runForecasting,
  resolveAnomaly,
  loginUser,
  registerUser,
  logoutUser,
  fetchUsers,
  changeUserRole,
  fetchActivityLogs,
  fetchDatasets,
  uploadCsvDataset,
  saveDatasetTransactions
} from '../store/auditSlice';

export const useAudit = () => {
  const dispatch = useDispatch();
  const state = useSelector((state) => state.audit);

  const changeDataSource = (source) => {
    dispatch(setDataSource(source));
  };

  const loadDemoData = () => {
    dispatch(fetchDemoData());
  };

  const changeModel = (model) => {
    dispatch(setSelectedModel(model));
  };

  const modifyModelParams = (params) => {
    dispatch(updateModelParams(params));
  };

  const toggleFeatureSelection = (feature) => {
    dispatch(toggleFeature(feature));
  };

  const changeTab = (tab) => {
    dispatch(setActiveTab(tab));
  };

  const setExpertModeStatus = (status) => {
    dispatch(setIsExpertMode(status));
  };

  const injectSimulation = (data) => {
    dispatch(addSimulationData(data));
    dispatch(runAnalysis());
    dispatch(runModelComparison());
    dispatch(runForecasting());
  };

  const clearSimulation = () => {
    dispatch(resetSimulation());
    dispatch(runAnalysis());
    dispatch(runModelComparison());
    dispatch(runForecasting());
  };

  const triggerAnalysis = () => {
    dispatch(runAnalysis());
    dispatch(runModelComparison());
    dispatch(runForecasting());
  };

  const triggerModelComparison = () => {
    dispatch(runModelComparison());
  };

  const triggerForecasting = () => {
    dispatch(runForecasting());
  };

  const resetError = () => {
    dispatch(clearError());
  };

  const updateTransactionsList = (list) => {
    dispatch(setTransactions(list));
  };

  const approveAnomaly = (txnId) => {
    dispatch(resolveAnomaly(txnId));
  };

  // Auth Operations
  const handleLogin = (credentials) => {
    return dispatch(loginUser(credentials));
  };

  const handleRegister = (details) => {
    return dispatch(registerUser(details));
  };

  const handleLogout = () => {
    dispatch(logoutUser());
  };

  const getPlatformUsers = () => {
    dispatch(fetchUsers());
  };

  const updateUserRole = (userId, role) => {
    dispatch(changeUserRole({ userId, role }));
  };

  const getActivityLogsList = () => {
    dispatch(fetchActivityLogs());
  };

  const getDatasetsList = () => {
    dispatch(fetchDatasets());
  };

  const uploadDatasetFile = (file) => {
    return dispatch(uploadCsvDataset(file));
  };

  const saveMappedTransactions = (datasetId, transactions) => {
    return dispatch(saveDatasetTransactions({ datasetId, transactions }));
  };

  return {
    ...state,
    changeDataSource,
    loadDemoData,
    changeModel,
    modifyModelParams,
    toggleFeatureSelection,
    changeTab,
    setExpertModeStatus,
    injectSimulation,
    clearSimulation,
    triggerAnalysis,
    triggerModelComparison,
    triggerForecasting,
    resetError,
    updateTransactionsList,
    approveAnomaly,
    handleLogin,
    handleRegister,
    handleLogout,
    getPlatformUsers,
    updateUserRole,
    getActivityLogsList,
    getDatasetsList,
    uploadDatasetFile,
    saveMappedTransactions
  };
};
