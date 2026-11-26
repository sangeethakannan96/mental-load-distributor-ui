import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FullCalendarComponent } from '@fullcalendar/angular';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import { TaskStatus } from '../../models/task-status';
import { AiService } from '../../services/ai.service';
import { FamilyService } from '../../services/family.service';
import { NotificationService } from '../../services/notification.service';
import { TaskService } from '../../services/task.service';

interface FamilyMember {
  id: string;
  name: string;
}

interface DailyTask {
  id: string;
  title: string;
  dueDate?: string | null;
  estimatedMinutes?: number;
  assignedTo?: FamilyMember | null;
  status: TaskStatus;
}

@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.css']
})
export class AiAssistantComponent implements OnInit {
  @ViewChild('weeklyCalendar') weeklyCalendar?: FullCalendarComponent;

  prompt = '';

  dailyPrompt = '';

  weeklyPrompt = '';

  monthlyPrompt = '';
  readonly taskStatus = TaskStatus;
  selectedDate: Date | null = new Date();
  selectedAssignee = '';
  selectedTabIndex = 0;
  selectedWeekDate: Date | null = new Date();
  weeklySelectedAssignee = '';
  weeklyTitle = '';
  tasks: DailyTask[] = [];
  members: FamilyMember[] = [];
  loadingDailyTasks = false;
  dailyTasksError = '';
  loadingMembers = false;
  membersError = '';
  weeklyCalendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin],
    initialView: 'dayGridWeek',
    headerToolbar: false,
    height: 'auto',
    firstDay: 1,
    dayMaxEvents: false,
    editable: false,
    datesSet: info => {
      Promise.resolve().then(() => {
        this.weeklyTitle = info.view.title;
        this.selectedWeekDate = new Date(
          info.start.getFullYear(),
          info.start.getMonth(),
          info.start.getDate()
        );
      });
    },
    eventClick: info => {
      const task = info.event.extendedProps['task'] as DailyTask;
      this.router.navigate(['/tasks', task.id]);
    },
    events: []
  };

  constructor(
    private aiService: AiService,
    private taskService: TaskService,
    private familyService: FamilyService,
    private notificationService: NotificationService,
    private router: Router,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    this.selectedTabIndex =
      this.route.snapshot.queryParamMap.get('tab') === 'weekly' ? 1 : 0;
    const planDate = this.route.snapshot.queryParamMap.get('date');
    if (planDate && /^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
      const parsedDate = new Date(`${planDate}T00:00:00`);
      if (!Number.isNaN(parsedDate.getTime())) {
        this.selectedDate = parsedDate;
        if (this.selectedTabIndex === 1) {
          this.selectedWeekDate = parsedDate;
          this.weeklyCalendarOptions = {
            ...this.weeklyCalendarOptions,
            initialDate: parsedDate
          };
        }
      }
    }

    this.loadDailyTasks();
    this.loadMembers();
  }

  loadDailyTasks(): void {
    this.loadingDailyTasks = true;
    this.dailyTasksError = '';
    this.taskService.getTasks().subscribe({
      next: (tasks: DailyTask[]) => {
        this.tasks = tasks;
        this.loadingDailyTasks = false;
        this.updateWeeklyEvents();
      },
      error: () => {
        this.loadingDailyTasks = false;
        this.dailyTasksError = 'Unable to load tasks for this day. Please try again.';
      }
    });
  }

  loadMembers(): void {
    this.loadingMembers = true;
    this.membersError = '';
    this.familyService.getMyFamilyUsers().subscribe({
      next: (members: FamilyMember[]) => {
        this.members = members;
        this.loadingMembers = false;
      },
      error: () => {
        this.loadingMembers = false;
        this.membersError = 'Unable to load family members. Please try again.';
      }
    });
  }

  get dailyTasks(): DailyTask[] {
    const selectedDate = this.toDateKey(this.selectedDate);

    return this.tasks.filter(task => {
      const dueDate = task.dueDate?.substring(0, 10);
      const matchesAssignee = !this.selectedAssignee ||
        task.assignedTo?.id === this.selectedAssignee;

      return dueDate === selectedDate && matchesAssignee;
    });
  }

  statusLabel(status: TaskStatus): string {
    switch (status) {
      case TaskStatus.Pending: return 'Pending';
      case TaskStatus.InProgress: return 'In progress';
      case TaskStatus.Completed: return 'Completed';
      case TaskStatus.Cancelled: return 'Cancelled';
      case TaskStatus.Deferred: return 'Deferred';
      default: return 'Unknown';
    }
  }

  onTabChange(index: number): void {
    this.selectedTabIndex = index;
    if (index === 1) {
      Promise.resolve().then(() => {
        const api = this.weeklyCalendar?.getApi();
        if (api && this.selectedWeekDate) {
          api.gotoDate(this.selectedWeekDate);
          api.updateSize();
        }
      });
    }
  }

  setWeeklyDate(date: Date | null): void {
    this.selectedWeekDate = date;
    if (date) {
      this.weeklyCalendar?.getApi().gotoDate(date);
    }
  }

  setWeeklyAssignee(assigneeId: string): void {
    this.weeklySelectedAssignee = assigneeId;
    this.updateWeeklyEvents();
  }

  navigateWeeklyCalendar(action: 'prev' | 'next' | 'today'): void {
    this.weeklyCalendar?.getApi()[action]();
  }

  generateDailyPlan() {
    if (!this.dailyPrompt.trim()) {

      this.notificationService.error(
        'Please tell us what is happening today.'
      );

      return;
    }

    this.aiService
      .generateDailyPlan({
        prompt: this.dailyPrompt.trim(),
        planDate: this.toDateKey(this.selectedDate) || null
      })
      .subscribe({

        next: (suggestions) => {

          sessionStorage.setItem('suggestionReviewMode', 'daily');
          sessionStorage.setItem(
            'suggestionPlanDate',
            this.toDateKey(this.selectedDate)
          );
          sessionStorage.setItem(
            'suggestions',
            JSON.stringify(suggestions)
          );

          this.router.navigate([
              '/review-suggestions'
          ]);

        },

        error: () => {

          this.notificationService.error(
            'Failed to generate daily plan.'
          );

        }

      });

  }



generateWeeklyPlan() {

  if (!this.weeklyPrompt.trim()) {

    this.notificationService.error(
      'Please tell us what is happening this week.'
    );

    return;
  }

  this.aiService
    .generateWeeklyPlan({
      prompt: this.weeklyPrompt.trim(),
      weekStartDate: this.toDateKey(this.weekStart(this.selectedWeekDate)) || null
    })
    .subscribe({

      next: (suggestions) => {

        sessionStorage.setItem('suggestionReviewMode', 'weekly');
        sessionStorage.setItem(
          'suggestionPlanDate',
          this.toDateKey(this.weekStart(this.selectedWeekDate))
        );
        sessionStorage.setItem(
          'suggestions',
          JSON.stringify(suggestions)
        );

        this.router.navigate([
          '/review-suggestions'
        ]);

      },

      error: () => {

        this.notificationService.error(
          'Failed to generate weekly plan.'
        );

      }

    });

}



generateMonthlyPlan() {

  if (!this.monthlyPrompt.trim()) {

    this.notificationService.error(
      'Please tell us what is happening this month.'
    );

    return;
  }

  this.aiService
    .generateMonthlyPlan(this.monthlyPrompt)
    .subscribe({

      next: (suggestions) => {

        sessionStorage.setItem('suggestionReviewMode', 'household');
        sessionStorage.setItem(
          'suggestions',
          JSON.stringify(suggestions)
        );

        this.router.navigate([
          '/review-suggestions'
        ]);

      },

      error: () => {

        this.notificationService.error(
          'Failed to generate monthly plan.'
        );

      }

    });

}

  generateEventPlan() {

    if (!this.prompt.trim()) {

      this.notificationService.error(
        'Please enter a description.'
      );

      return;
    }

    this.aiService
      .generateEventPlan(this.prompt)
      .subscribe({

        next: (suggestions) => {

          sessionStorage.setItem('suggestionReviewMode', 'household');
          sessionStorage.setItem(
            'suggestions',
            JSON.stringify(suggestions)
          );

          this.router.navigate([
            '/review-suggestions'
          ]);

        },

         error: () => {

          this.notificationService.error(
            'Failed to generate suggestions.'
          );

        }

      });

    }

  private toDateKey(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private weekStart(date: Date | null): Date | null {
    if (!date) return null;

    const result = new Date(date);
    const day = result.getDay();
    const daysSinceMonday = (day + 6) % 7;
    result.setDate(result.getDate() - daysSinceMonday);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  private updateWeeklyEvents(): void {
    const events: EventInput[] = this.tasks
      .filter(task => {
        if (!task.dueDate) return false;
        const date = task.dueDate.substring(0, 10);
        const parsed = new Date(`${date}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            Number.isNaN(parsed.getTime()) ||
            parsed.toISOString().substring(0, 10) !== date) {
          return false;
        }
        return !this.weeklySelectedAssignee ||
          task.assignedTo?.id === this.weeklySelectedAssignee;
      })
      .map(task => {
        const date = task.dueDate!.substring(0, 10);
        return {
          id: task.id,
          title: `${task.title} — ${task.assignedTo?.name || 'Unassigned'}`,
          start: date,
          allDay: true,
          backgroundColor: task.status === TaskStatus.Completed ? '#64748b' :
            task.status === TaskStatus.Cancelled ? '#9a6d6d' : '#6264a7',
          borderColor: 'transparent',
          extendedProps: { task }
        };
      });

    this.weeklyCalendarOptions = {
      ...this.weeklyCalendarOptions,
      events
    };
  }

}
