import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { TaskStatus } from '../../models/task-status';
import { AiService } from '../../services/ai.service';
import { FamilyService } from '../../services/family.service';
import { NotificationService } from '../../services/notification.service';
import { TaskService } from '../../services/task.service';
import { AiAssistantComponent } from './ai-assistant.component';

describe('AiAssistantComponent', () => {
  let component: AiAssistantComponent;
  let fixture: ComponentFixture<AiAssistantComponent>;
  let generateDailyPlan: jasmine.Spy;
  let generateWeeklyPlan: jasmine.Spy;
  let generateMonthlyPlan: jasmine.Spy;
  let generateEventPlan: jasmine.Spy;

  const tasks = [
    {
      id: '1',
      title: 'Alex task',
      dueDate: '2026-11-26T00:00:00Z',
      assignedTo: { id: 'alex', name: 'Alex' },
      status: TaskStatus.Pending,
      recurrence: 'Weekly'
    },
    {
      id: '2',
      title: 'Sam task',
      dueDate: '2026-11-26',
      assignedTo: { id: 'sam', name: 'Sam' },
      status: TaskStatus.Completed,
      recurrence: 'Daily'
    },
    {
      id: '3',
      title: 'Tomorrow task',
      dueDate: '2026-11-27',
      assignedTo: { id: 'alex', name: 'Alex' },
      status: TaskStatus.Pending,
      recurrence: 3
    },
    {
      id: '4',
      title: 'Anniversary dinner',
      dueDate: '2026-11-30',
      assignedTo: { id: 'alex', name: 'Alex' },
      status: TaskStatus.Pending,
      recurrence: 'None'
    }
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [AiAssistantComponent],
      imports: [CommonModule, FormsModule],
      providers: [
        {
          provide: AiService,
          useValue: {
            generateDailyPlan: generateDailyPlan = jasmine.createSpy('generateDailyPlan')
              .and.returnValue(of([])),
            generateWeeklyPlan: generateWeeklyPlan = jasmine.createSpy('generateWeeklyPlan')
              .and.returnValue(of([])),
            generateMonthlyPlan: generateMonthlyPlan = jasmine.createSpy('generateMonthlyPlan')
              .and.returnValue(of([])),
            generateEventPlan: generateEventPlan = jasmine.createSpy('generateEventPlan')
              .and.returnValue(of([]))
          }
        },
        { provide: TaskService, useValue: { getTasks: () => of(tasks) } },
        {
          provide: FamilyService,
          useValue: {
            getMyFamilyUsers: () => of([
              { id: 'alex', name: 'Alex' },
              { id: 'sam', name: 'Sam' }
            ])
          }
        },
        { provide: NotificationService, useValue: { error: jasmine.createSpy('error') } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: { get: () => null } } }
        }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    });

    fixture = TestBed.createComponent(AiAssistantComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows all users on the selected date by default', () => {
    component.selectedDate = new Date(2026, 10, 26);

    expect(component.selectedAssignee).toBe('');
    expect(component.dailyTasks.map(task => task.id)).toEqual(['1', '2']);
  });

  it('filters the selected date by user', () => {
    component.selectedDate = new Date(2026, 10, 26);
    component.selectedAssignee = 'sam';

    expect(component.dailyTasks.map(task => task.id)).toEqual(['2']);
  });

  it('sends the prompt and selected date to generate daily suggestions', () => {
    component.dailyPrompt = '  Plan a busy day  ';
    component.selectedDate = new Date(2026, 10, 26);

    component.generateDailyPlan();

    expect(generateDailyPlan).toHaveBeenCalledWith({
      prompt: 'Plan a busy day',
      planDate: '2026-11-26'
    });
  });

  it('sends the Monday of the selected week to generate weekly suggestions', () => {
    component.weeklyPrompt = '  Reschedule household tasks  ';
    component.selectedWeekDate = new Date(2026, 10, 26);

    component.generateWeeklyPlan();

    expect(generateWeeklyPlan).toHaveBeenCalledWith({
      prompt: 'Reschedule household tasks',
      weekStartDate: '2026-11-23'
    });
  });

  it('sends the first day of the selected month to generate monthly suggestions', () => {
    component.monthlyPrompt = '  Plan household maintenance  ';
    component.selectedMonthDate = new Date(2026, 10, 26);

    component.generateMonthlyPlan();

    expect(generateMonthlyPlan).toHaveBeenCalledWith({
      prompt: 'Plan household maintenance',
      monthStartDate: '2026-11-01'
    });
  });

  it('shows only weekly recurring tasks in the weekly calendar', () => {
    const events = component.weeklyCalendarOptions.events as any[];

    expect(events.map(event => event.id)).toEqual(['1']);
  });

  it('shows only monthly recurring tasks in the monthly calendar', () => {
    const events = component.monthlyCalendarOptions.events as any[];

    expect(events.map(event => event.id)).toEqual(['3']);
  });

  it('sends a trimmed prompt to generate event suggestions', () => {
    component.prompt = '  Prepare for an anniversary dinner  ';

    component.generateEventPlan();

    expect(generateEventPlan).toHaveBeenCalledWith({
      prompt: 'Prepare for an anniversary dinner'
    });
  });

  it('shows only non-recurring event tasks in the event calendar', () => {
    const events = component.eventCalendarOptions.events as any[];

    expect(events.map(event => event.id)).toEqual(['4']);
  });
});
