import api from '@/utils/axios';

export const fitnessLeadsApi = {
	options(signal) {
		return api.get('/fitness-leads/options', { signal }).then(r => r.data);
	},
	credentials(signal) {
		return api.get('/fitness-leads/credentials', { signal }).then(r => r.data);
	},
	saveCredential(provider, fields, signal) {
		return api
			.put(`/fitness-leads/providers/${provider}/credential`, { fields }, { signal })
			.then(r => r.data);
	},
	removeCredential(provider, signal) {
		return api
			.delete(`/fitness-leads/providers/${provider}/credential`, { signal })
			.then(r => r.data);
	},
	listJobs(signal) {
		return api.get('/fitness-leads/jobs', { signal }).then(r => r.data);
	},
	setJobFavorite(jobId, isFavorite, signal) {
		return api
			.put(`/fitness-leads/jobs/${jobId}/favorite`, { isFavorite }, { signal })
			.then(r => r.data);
	},
	deleteJob(jobId, signal) {
		return api.delete(`/fitness-leads/jobs/${jobId}`, { signal }).then(r => r.data);
	},
	finalizeJob(jobId, signal) {
		return api
			.post(`/fitness-leads/jobs/${jobId}/finalize`, {}, { signal, timeout: 30000 })
			.then(r => r.data);
	},
	startJob(payload, signal) {
		return api.post('/fitness-leads/jobs', payload, { signal, timeout: 30000 }).then(r => r.data);
	},
	stopJob(jobId, signal) {
		return api.post(`/fitness-leads/jobs/${jobId}/stop`, {}, { signal, timeout: 30000 }).then(r => r.data);
	},
	/** Goes on with a search that stopped, from the place it reached. */
	resumeJob(jobId, signal) {
		return api.post(`/fitness-leads/jobs/${jobId}/resume`, {}, { signal, timeout: 40000 }).then(r => r.data);
	},
	/** With `since`, only the leads that changed after that moment. */
	getJob(jobId, { since, signal } = {}) {
		return api.get(`/fitness-leads/jobs/${jobId}`, { params: since ? { since } : {}, signal, timeout: 40000 }).then(r => r.data);
	},
	listLeads(jobId, signal) {
		return api
			.get('/fitness-leads/leads', { params: jobId ? { jobId } : {}, signal })
			.then(r => r.data);
	},
	suggestKeywords(payload, signal) {
		return api
			.post('/fitness-leads/suggest-keywords', payload, { signal, timeout: 90000 })
			.then(r => r.data);
	},
};
