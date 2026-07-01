import { useSelector, useDispatch } from 'react-redux';
import {
  setDataSource,
  setTransactions,
  setSelectedModel,
  updateModelParams,
  toggleFeature,
  setActiveTab,
  setIsEnterprise,
  setIsModalOpen,
  setIsExpertMode,
  addSimulationData,
  resetSimulation,
  clearError,
  runAnalysis,
  fetchDemoData,
  runModelComparison,
  runForecasting,
  resolveAnomaly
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

  const setEnterpriseStatus = (status) => {
    dispatch(setIsEnterprise(status));
  };

  const setModalOpen = (isOpen) => {
    dispatch(setIsModalOpen(isOpen));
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

  return {
    ...state,
    changeDataSource,
    loadDemoData,
    changeModel,
    modifyModelParams,
    toggleFeatureSelection,
    changeTab,
    setEnterpriseStatus,
    setModalOpen,
    setExpertModeStatus,
    injectSimulation,
    clearSimulation,
    triggerAnalysis,
    triggerModelComparison,
    triggerForecasting,
    resetError,
    updateTransactionsList,
    approveAnomaly
  };
};
