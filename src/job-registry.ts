import { EventEmitter } from 'events';

/**
 * In-memory Job Registry — quản lý trạng thái runtime của các job đang chạy.
 * Mỗi job có: status, abortFlag, pauseFlag.
 * Scraper kiểm tra flags này trong vòng lặp để hỗ trợ pause/stop.
 */

export interface JobRuntime {
    jobId: string;
    status: 'running' | 'paused' | 'stopping' | 'completed' | 'failed';
    aborted: boolean;
    paused: boolean;
    leadsFound: number;
}

class JobRegistry {
    private jobs = new Map<string, JobRuntime>();

    /** Đăng ký job mới */
    register(jobId: string): void {
        this.jobs.set(jobId, {
            jobId,
            status: 'running',
            aborted: false,
            paused: false,
            leadsFound: 0,
        });
    }

    /** Lấy runtime info */
    get(jobId: string): JobRuntime | undefined {
        return this.jobs.get(jobId);
    }

    /** Lấy tất cả active jobs */
    getAll(): JobRuntime[] {
        return Array.from(this.jobs.values());
    }

    /** Pause job — scraper sẽ chờ trong vòng lặp */
    pause(jobId: string): boolean {
        const job = this.jobs.get(jobId);
        if (!job || job.aborted) return false;
        job.paused = true;
        job.status = 'paused';
        return true;
    }

    /** Resume job */
    resume(jobId: string): boolean {
        const job = this.jobs.get(jobId);
        if (!job || job.aborted) return false;
        job.paused = false;
        job.status = 'running';
        return true;
    }

    /** Stop job — sẽ abort và xóa data */
    stop(jobId: string): boolean {
        const job = this.jobs.get(jobId);
        if (!job) return false;
        job.aborted = true;
        job.paused = false;
        job.status = 'stopping';
        return true;
    }

    /** Đánh dấu hoàn thành */
    complete(jobId: string): void {
        const job = this.jobs.get(jobId);
        if (job) {
            job.status = 'completed';
        }
    }

    /** Đánh dấu lỗi */
    fail(jobId: string): void {
        const job = this.jobs.get(jobId);
        if (job) {
            job.status = 'failed';
        }
    }

    /** Tăng số leads found */
    incrementLeads(jobId: string, count: number = 1): void {
        const job = this.jobs.get(jobId);
        if (job) {
            job.leadsFound += count;
        }
    }

    /** Xóa job khỏi registry (sau khi hoàn thành/cleanup) */
    remove(jobId: string): void {
        this.jobs.delete(jobId);
    }

    /** Kiểm tra job có bị abort không — scraper gọi hàm này mỗi vòng lặp */
    isAborted(jobId: string): boolean {
        const job = this.jobs.get(jobId);
        return job?.aborted ?? false;
    }

    /** Chờ nếu job đang paused — scraper gọi hàm này mỗi vòng lặp */
    async waitIfPaused(jobId: string): Promise<void> {
        const job = this.jobs.get(jobId);
        if (!job) return;

        while (job.paused && !job.aborted) {
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }
}

// Singleton
export const jobRegistry = new JobRegistry();
