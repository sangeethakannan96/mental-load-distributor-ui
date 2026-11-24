import { EventInput } from '@fullcalendar/core';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { FullCalendarModule } from '@fullcalendar/angular';
import { of, throwError } from 'rxjs';
import { TaskStatus } from '../models/task-status';
import { TaskService } from '../services/task.service';
import { FamilyService } from '../services/family.service';
import { CalendarComponent } from './calendar.component';

describe('CalendarComponent', () => {
  let component: CalendarComponent;
  let taskService: jasmine.SpyObj<TaskService>;
  let familyService: jasmine.SpyObj<FamilyService>;

  function events(): EventInput[] {
    return component.calendarOptions.events as EventInput[];
  }

  beforeEach(() => {
    taskService = jasmine.createSpyObj<TaskService>('TaskService', ['getTasks']);
    familyService = jasmine.createSpyObj<FamilyService>('FamilyService', ['getMyFamilyUsers']);
    component = new CalendarComponent(taskService, familyService);
  });

  describe('CalendarComponent rendering', () => {
    it('renders a task and opens its details when selected', async () => {
      const taskService = jasmine.createSpyObj<TaskService>('TaskService', ['getTasks']);
      const familyService = jasmine.createSpyObj<FamilyService>('FamilyService', ['getMyFamilyUsers']);
      const today = new Date();
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      taskService.getTasks.and.returnValue(of([
        { id: '1', title: 'Calendar task', dueDate: date, status: TaskStatus.Pending, assignedTo: { id: 'a', name: 'Alex' } },
        { id: '2', title: 'Other task', dueDate: date, status: TaskStatus.Pending, assignedTo: { id: 'b', name: 'Sam' } }
      ]));
      familyService.getMyFamilyUsers.and.returnValue(of([{ id: 'a', name: 'Alex' }, { id: 'b', name: 'Sam' }]));
      await TestBed.configureTestingModule({
        declarations: [CalendarComponent],
        imports: [FullCalendarModule, RouterTestingModule, NoopAnimationsModule,
          MatButtonModule, MatFormFieldModule, MatIconModule, MatSelectModule],
        providers: [
          { provide: TaskService, useValue: taskService },
          { provide: FamilyService, useValue: familyService }
        ]
      }).compileComponents();

      const fixture = TestBed.createComponent(CalendarComponent);
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
      const event: HTMLElement | null = fixture.nativeElement.querySelector('.fc-event');
      expect(event?.textContent).toContain('Calendar task');
      event?.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.task-details')?.textContent).toContain('Calendar task');
      const assigneeSelect: HTMLElement = fixture.nativeElement.querySelectorAll('mat-select')[1];
      expect(assigneeSelect.textContent).toContain('Everyone');
      assigneeSelect.click();
      fixture.detectChanges();
      await Promise.resolve();
      const sam = Array.from(document.querySelectorAll('mat-option')).find(option => option.textContent?.trim() === 'Sam');
      expect(sam).toBeDefined();
      (sam as HTMLElement).click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.task-details')).toBeNull();
      expect(fixture.nativeElement.querySelector('.fc-event')?.textContent).toContain('Other task');
      expect(fixture.nativeElement.querySelectorAll('.fc-event').length).toBe(1);
      assigneeSelect.click();
      fixture.detectChanges();
      await Promise.resolve();
      const everyone = Array.from(document.querySelectorAll('mat-option')).find(option => option.textContent?.trim() === 'Everyone');
      expect(everyone).toBeDefined();
      (everyone as HTMLElement).click();
      fixture.detectChanges();
      expect(assigneeSelect.textContent).toContain('Everyone');
      expect(fixture.nativeElement.querySelectorAll('.fc-event').length).toBe(2);
      fixture.componentInstance.changeView('dayGridMonth');
      await Promise.resolve();
      fixture.detectChanges();
      expect(fixture.componentInstance.calendar?.getApi().view.type).toBe('dayGridMonth');
      expect(fixture.componentInstance.title).not.toBe('');
    });
  });

  it('shows dated active tasks as all-day entries without shifting their due date', () => {
    taskService.getTasks.and.returnValue(of([
      { id: '1', title: 'Active', dueDate: '2026-11-24T00:00:00Z', status: TaskStatus.Pending },
      { id: '2', title: 'Done', dueDate: '2026-11-25', status: TaskStatus.Completed },
      { id: '3', title: 'No date', status: TaskStatus.Pending },
      { id: '4', title: 'Invalid', dueDate: '2026-02-30', status: TaskStatus.Pending },
      { id: '5', title: 'Cancelled', dueDate: '2026-11-24', status: TaskStatus.Cancelled }
    ]));

    component.loadTasks();

    expect(events().length).toBe(1);
    expect(events()[0].start).toBe('2026-11-24');
    expect(events()[0].allDay).toBeTrue();
    expect(component.invalidDateCount).toBe(1);
    expect(component.calendarOptions.editable).toBeFalse();

    component.setFilter('completed');
    expect(events().map(event => event.id)).toEqual(['2']);
    component.setFilter('all');
    expect(events().map(event => event.id)).toEqual(['1', '2', '5']);
  });

  it('reports loading failures and clears the error after a successful retry', () => {
    taskService.getTasks.and.returnValues(throwError(() => new Error('offline')), of([]));

    component.loadTasks();
    expect(component.loading).toBeFalse();
    expect(component.error).toContain('Unable to load');

    component.loadTasks();
    expect(component.error).toBe('');
    expect(events()).toEqual([]);
  });

  it('combines assignee and status filters using member IDs', () => {
    taskService.getTasks.and.returnValue(of([
      { id: '1', title: 'Active', dueDate: '2026-11-24', status: TaskStatus.Pending, assignedTo: { id: 'a', name: 'Alex' } },
      { id: '2', title: 'Completed', dueDate: '2026-11-24', status: TaskStatus.Completed, assignedTo: { id: 'a', name: 'Alex' } },
      { id: '3', title: 'Same name', dueDate: '2026-11-24', status: TaskStatus.Pending, assignedTo: { id: 'b', name: 'Alex' } },
      { id: '4', title: 'Unassigned', dueDate: '2026-11-24', status: TaskStatus.Pending }
    ]));
    component.loadTasks();
    component.setAssignee('a');
    expect(events().map(event => event.id)).toEqual(['1']);
    component.setFilter('completed');
    expect(events().map(event => event.id)).toEqual(['2']);
    component.setFilter('all');
    expect(events().map(event => event.id)).toEqual(['1', '2']);
    component.setAssignee('');
    expect(events().map(event => event.id)).toEqual(['1', '2', '3', '4']);
  });

  it('reports member loading failures and allows retry', () => {
    familyService.getMyFamilyUsers.and.returnValues(
      throwError(() => new Error('offline')),
      of([{ id: 'a', name: 'Alex' }])
    );
    component.loadMembers();
    expect(component.membersError).toContain('Unable to load');
    component.loadMembers();
    expect(component.membersError).toBe('');
    expect(component.members).toEqual([{ id: 'a', name: 'Alex' }]);
  });
});
