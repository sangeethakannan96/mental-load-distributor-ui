import { Component, OnInit, ViewChild } from '@angular/core';
import { FullCalendarComponent } from '@fullcalendar/angular';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import { TaskStatus } from '../models/task-status';
import { TaskService } from '../services/task.service';
import { FamilyService } from '../services/family.service';

interface FamilyMember {
  id: string;
  name: string;
}

interface CalendarTask {
  id: string;
  title: string;
  description?: string;
  dueDate?: string | null;
  estimatedMinutes?: number;
  assignedTo?: FamilyMember | null;
  status: TaskStatus;
}

type TaskFilter = 'active' | 'all' | 'completed';

@Component({
  selector: 'app-calendar',
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css']
})
export class CalendarComponent implements OnInit {
  @ViewChild('calendar') calendar?: FullCalendarComponent;

  tasks: CalendarTask[] = [];
  members: FamilyMember[] = [];
  selectedTask: CalendarTask | null = null;
  filter: TaskFilter = 'active';
  selectedAssignee = '';
  title = '';
  loading = false;
  error = '';
  loadingMembers = false;
  membersError = '';
  invalidDateCount = 0;

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, timeGridPlugin],
    initialView: 'timeGridWeek',
    headerToolbar: false,
    height: 'auto',
    nowIndicator: true,
    dayMaxEvents: true,
    eventInteractive: true,
    editable: false,
    datesSet: info => {
      const title = info.view.title;
      // FullCalendar can call this while Angular is checking the view.
      Promise.resolve().then(() => this.title = title);
    },
    eventClick: info => {
      this.selectedTask = info.event.extendedProps['task'] as CalendarTask;
    },
    events: []
  };

  constructor(private taskService: TaskService, private familyService: FamilyService) {}

  ngOnInit(): void {
    this.loadTasks();
    this.loadMembers();
  }

  loadTasks(): void {
    this.loading = true;
    this.error = '';
    this.taskService.getTasks().subscribe({
      next: (tasks: CalendarTask[]) => {
        this.tasks = tasks;
        this.loading = false;
        this.updateEvents();
      },
      error: () => {
        this.loading = false;
        this.error = 'Unable to load tasks. Please try again.';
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

  setFilter(filter: TaskFilter): void {
    this.filter = filter;
    this.selectedTask = null;
    this.updateEvents();
  }

  setAssignee(assigneeId: string): void {
    this.selectedAssignee = assigneeId;
    this.selectedTask = null;
    this.updateEvents();
  }

  changeView(view: string): void {
    this.calendar?.getApi().changeView(view);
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

  private updateEvents(): void {
    this.invalidDateCount = 0;
    const events: EventInput[] = [];

    for (const task of this.tasks) {
      if (!task.dueDate) continue;
      const date = task.dueDate.substring(0, 10);
      const parsed = new Date(`${date}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          Number.isNaN(parsed.getTime()) || parsed.toISOString().substring(0, 10) !== date) {
        this.invalidDateCount++;
        continue;
      }
      if (this.filter === 'active' &&
          (task.status === TaskStatus.Completed || task.status === TaskStatus.Cancelled)) continue;
      if (this.filter === 'completed' && task.status !== TaskStatus.Completed) continue;
      if (this.selectedAssignee && task.assignedTo?.id !== this.selectedAssignee) continue;

      events.push({
        id: task.id,
        title: task.title,
        start: date,
        allDay: true,
        backgroundColor: task.status === TaskStatus.Completed ? '#64748b' :
          task.status === TaskStatus.Cancelled ? '#9a6d6d' : '#6264a7',
        borderColor: 'transparent',
        extendedProps: { task }
      });
    }
    this.calendarOptions = { ...this.calendarOptions, events };
  }
}
