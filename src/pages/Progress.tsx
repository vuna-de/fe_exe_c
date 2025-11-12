import { CheckCircle2, ChevronLeft, ChevronRight, Dumbbell, Edit2, Plus, Utensils, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';

interface Meal {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  weightGrams?: number;
}

interface Exercise {
  _id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  caloriesBurned: number;
  videoUrl?: string;
  difficulty?: 'basic' | 'intermediate' | 'advanced';
}

interface DailyPlan {
  _id: string;
  name: string;
}

interface WeeklyPlan {
  _id: string;
  name: string;
}

interface ProgressMeal {
  time: string;
  mealId: Meal | string;
  completed: boolean;
}

interface ProgressExercise {
  time: string;
  exerciseId: Exercise | string;
  completed: boolean;
}

interface ProgressEntry {
  _id: string;
  date: string;
  meals: ProgressMeal[];
  exercises: ProgressExercise[];
  notes?: string;
}

const Progress = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [entries, setEntries] = useState<ProgressEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showApplyPlan, setShowApplyPlan] = useState(false);
  const [showEditDay, setShowEditDay] = useState(false);
  const [dailyPlans, setDailyPlans] = useState<DailyPlan[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<WeeklyPlan[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [applyPlanType, setApplyPlanType] = useState<'daily' | 'weekly'>('daily');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [applyStartDate, setApplyStartDate] = useState('');
  const [applyEndDate, setApplyEndDate] = useState('');

  // Edit day form
  const [editMeals, setEditMeals] = useState<Array<{ time: string; mealId: string; completed: boolean }>>([]);
  const [editExercises, setEditExercises] = useState<Array<{ time: string; exerciseId: string; completed: boolean }>>([]);
  const [editNotes, setEditNotes] = useState('');

  // Detail modal
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  const weekStart = useMemo(() => {
    const date = new Date(currentDate);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday
    return new Date(date.setDate(diff));
  }, [currentDate]);

  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);
      days.push(date);
    }
    return days;
  }, [weekStart]);

  const loadProgress = useCallback(async () => {
    try {
      setLoading(true);
      const start = new Date(weekStart);
      start.setHours(0, 0, 0, 0);
      const end = new Date(weekStart);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);

      const res = await api.get('/progress', {
        params: {
          startDate: start.toISOString(),
          endDate: end.toISOString(),
        },
      });
      setEntries(res.data.data);
    } catch {
      toast.error('Không thể tải tiến trình');
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  const loadPlansAndLibrary = useCallback(async () => {
    try {
      const [dailyRes, weeklyRes, mealsRes, exRes] = await Promise.all([
        api.get('/user/plans'),
        api.get('/user/weekly-plans'),
        api.get('/user/meals'),
        api.get('/user/exercises'),
      ]);
      setDailyPlans(dailyRes.data.data);
      setWeeklyPlans(weeklyRes.data.data);
      setMeals(mealsRes.data.data);
      setExercises(exRes.data.data);
    } catch {
      toast.error('Không thể tải dữ liệu');
    }
  }, []);

  useEffect(() => {
    loadProgress();
    loadPlansAndLibrary();
  }, [loadProgress, loadPlansAndLibrary]);


  // Re-sync editMeals when meals list is loaded and modal is open
  useEffect(() => {
    if (showEditDay && selectedDate && meals.length > 0 && editMeals.length > 0) {
      const entry = getEntryForDate(selectedDate);
      if (entry) {
        // Check if any editMeal has empty or invalid mealId
        const needsUpdate = editMeals.some((editMeal) => {
          if (!editMeal.mealId) return true;
          return !meals.some((m) => String(m._id) === editMeal.mealId);
        });
        
        if (needsUpdate) {
          // Update editMeals with correct IDs now that meals list is available
          const updatedMeals = editMeals.map((editMeal) => {
            // If mealId is empty or not found in meals list, try to find it
            if (!editMeal.mealId || !meals.some((m) => String(m._id) === editMeal.mealId)) {
              // Find the corresponding meal from entry
              const entryMeal = entry.meals.find((em) => em.time === editMeal.time);
              if (entryMeal) {
                let mealIdValue = '';
                if (typeof entryMeal.mealId === 'object' && entryMeal.mealId !== null && '_id' in entryMeal.mealId) {
                  mealIdValue = String(entryMeal.mealId._id);
                } else if (entryMeal.mealId) {
                  mealIdValue = String(entryMeal.mealId);
                }
                
                // Verify it exists in meals list
                if (mealIdValue && meals.some((m) => String(m._id) === mealIdValue)) {
                  return { ...editMeal, mealId: mealIdValue };
                }
                
                // Try matching by name if ID doesn't match
                if (typeof entryMeal.mealId === 'object' && entryMeal.mealId !== null && 'name' in entryMeal.mealId) {
                  const foundMeal = meals.find((m) => m.name === (entryMeal.mealId as Meal).name);
                  if (foundMeal) {
                    return { ...editMeal, mealId: String(foundMeal._id) };
                  }
                }
              }
            }
            return editMeal;
          });
          
          setEditMeals(updatedMeals);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals.length, showEditDay, selectedDate]);

  const getEntryForDate = (date: Date): ProgressEntry | undefined => {
    const dateStr = date.toISOString().split('T')[0];
    return entries.find((e) => {
      const entryDateStr = typeof e.date === 'string' ? e.date.split('T')[0] : new Date(e.date).toISOString().split('T')[0];
      return entryDateStr === dateStr;
    });
  };

  // Extended meals list that includes meals from entry if they're not in user's meals list
  const extendedMeals = useMemo(() => {
    const mealsMap = new Map<string, Meal>();
    
    // Add all meals from user library
    meals.forEach((meal) => {
      mealsMap.set(String(meal._id), meal);
    });
    
    // Add meals from selected entry if they're not already in the map
    if (showEditDay && selectedDate) {
      // Find entry directly without calling function to avoid dependency issues
      const dateStr = selectedDate.toISOString().split('T')[0];
      const entry = entries.find((e) => {
        const entryDateStr = typeof e.date === 'string' ? e.date.split('T')[0] : new Date(e.date).toISOString().split('T')[0];
        return entryDateStr === dateStr;
      });
      
      if (entry) {
        entry.meals.forEach((m) => {
          if (typeof m.mealId === 'object' && m.mealId !== null) {
            const mealObj = m.mealId as Meal;
            const mealId = String(mealObj._id);
            if (!mealsMap.has(mealId)) {
              mealsMap.set(mealId, mealObj);
            }
          }
        });
      }
    }
    
    return Array.from(mealsMap.values());
  }, [meals, showEditDay, selectedDate, entries]);

  const handleApplyPlan = async () => {
    try {
      if (!selectedPlanId) {
        toast.error('Vui lòng chọn kế hoạch');
        return;
      }

      if (applyPlanType === 'daily') {
        if (!applyStartDate || !applyEndDate) {
          toast.error('Vui lòng chọn khoảng thời gian');
          return;
        }
        await api.post('/progress/apply-daily', {
          planId: selectedPlanId,
          startDate: applyStartDate,
          endDate: applyEndDate,
        });
        toast.success('Đã áp dụng kế hoạch ngày');
      } else {
        if (!applyStartDate) {
          toast.error('Vui lòng chọn ngày bắt đầu tuần');
          return;
        }
        await api.post('/progress/apply-weekly', {
          weeklyPlanId: selectedPlanId,
          weekStartDate: applyStartDate,
        });
        toast.success('Đã áp dụng kế hoạch tuần');
      }
      setShowApplyPlan(false);
      setSelectedPlanId('');
      setApplyStartDate('');
      setApplyEndDate('');
      loadProgress();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Có lỗi xảy ra';
      toast.error(message);
    }
  };

  const handleEditDay = (date: Date) => {
    const entry = getEntryForDate(date);
    if (entry) {
      const mappedMeals = entry.meals.map((m) => {
        // Extract mealId - handle both populated object and string/ObjectId
        let mealIdValue = '';
        
        // Simple extraction: if it's an object with _id, get _id; otherwise use the value directly
        if (typeof m.mealId === 'object' && m.mealId !== null) {
          // It's a populated Meal object
          const mealObj = m.mealId as Meal;
          
          if (mealObj._id) {
            // Direct string conversion - should work for both string and ObjectId
            mealIdValue = String(mealObj._id);
          }
        } else if (m.mealId) {
          // It's a string or ObjectId
          mealIdValue = String(m.mealId);
        }
        
        // Verify the ID exists in meals list, but keep the original ID if not found
        // (meal might be from a plan/public meals not in user library)
        if (mealIdValue && meals.length > 0) {
          const foundMeal = meals.find((meal) => {
            const mealIdStr = String(meal._id);
            return mealIdStr === mealIdValue;
          });
          
          if (!foundMeal) {
            // Try to find by matching the populated object's name as fallback
            if (typeof m.mealId === 'object' && m.mealId !== null && 'name' in m.mealId) {
              const foundByName = meals.find((meal) => meal.name === (m.mealId as Meal).name);
              if (foundByName) {
                mealIdValue = String(foundByName._id);
              }
            }
          }
        }
        
        return {
          time: m.time,
          mealId: mealIdValue,
          completed: m.completed,
        };
      });
      setEditMeals(mappedMeals);
      setEditExercises(
        entry.exercises.map((e) => {
          // Extract exerciseId - handle both populated object and string/ObjectId
          let exerciseIdValue = '';
          
          if (typeof e.exerciseId === 'object' && e.exerciseId !== null) {
            // It's a populated Exercise object - extract _id
            const exerciseObj = e.exerciseId as Exercise;
            if (exerciseObj._id) {
              exerciseIdValue = String(exerciseObj._id);
            }
          } else if (e.exerciseId) {
            // It's a string or ObjectId - convert to string
            exerciseIdValue = String(e.exerciseId);
          }
          
          // Verify the ID exists in exercises list and update if needed
          if (exerciseIdValue && exercises.length > 0) {
            // Check if ID exists in exercises list
            const existsInExercises = exercises.some((ex) => String(ex._id) === exerciseIdValue);
            
            if (!existsInExercises) {
              // If not found, try to find by matching the populated object's name
              if (typeof e.exerciseId === 'object' && e.exerciseId !== null && 'name' in e.exerciseId) {
                const foundExercise = exercises.find((ex) => ex.name === (e.exerciseId as Exercise).name);
                if (foundExercise) {
                  exerciseIdValue = String(foundExercise._id);
                }
              }
            }
          }
          
          return {
            time: e.time,
            exerciseId: exerciseIdValue,
            completed: e.completed,
          };
        })
      );
      setEditNotes(entry.notes || '');
    } else {
      setEditMeals([]);
      setEditExercises([]);
      setEditNotes('');
    }
    setSelectedDate(date);
    setShowEditDay(true);
  };

  const handleSaveDay = async () => {
    if (!selectedDate) return;
    try {
      await api.post('/progress', {
        date: selectedDate.toISOString().split('T')[0],
        meals: editMeals,
        exercises: editExercises,
        notes: editNotes,
      });
      toast.success('Đã lưu tiến trình');
      setShowEditDay(false);
      setSelectedDate(null);
      loadProgress();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Có lỗi xảy ra';
      toast.error(message);
    }
  };

  const handleToggleCompletion = async (date: Date, type: 'meal' | 'exercise', index: number) => {
    const dateStr = date.toISOString().split('T')[0];
    const entry = getEntryForDate(date);
    
    // Check if entry exists and has the item
    if (!entry) {
      toast.error('Vui lòng thêm món ăn/bài tập cho ngày này trước');
      return;
    }
    
    if (type === 'meal' && (!entry.meals || !entry.meals[index])) {
      toast.error('Không tìm thấy món ăn');
      return;
    }
    
    if (type === 'exercise' && (!entry.exercises || !entry.exercises[index])) {
      toast.error('Không tìm thấy bài tập');
      return;
    }
    
    // Kiểm tra xem đã đến giờ chưa (chỉ kiểm tra khi đang check, không kiểm tra khi uncheck)
    const item = type === 'meal' ? entry.meals[index] : entry.exercises[index];
    if (!item.completed && !canToggleCompletion(date, item.time)) {
      toast.error('Chưa đến giờ! Bạn chỉ có thể đánh dấu hoàn thành sau khi đến giờ đã lên lịch.');
      return;
    }
    
    try {
      // Optimistic update - update UI immediately
      setEntries((prev) => {
        return prev.map((e) => {
          const entryDateStr = typeof e.date === 'string' ? e.date.split('T')[0] : new Date(e.date).toISOString().split('T')[0];
          if (entryDateStr === dateStr) {
            const updated = { ...e };
            if (type === 'meal' && updated.meals && updated.meals[index]) {
              updated.meals = [...updated.meals];
              updated.meals[index] = { ...updated.meals[index], completed: !updated.meals[index].completed };
            } else if (type === 'exercise' && updated.exercises && updated.exercises[index]) {
              updated.exercises = [...updated.exercises];
              updated.exercises[index] = { ...updated.exercises[index], completed: !updated.exercises[index].completed };
            }
            return updated;
          }
          return e;
        });
      });
      
      const res = await api.post('/progress/toggle-completion', {
        date: dateStr,
        type,
        index,
      });
      
      // Update with server response
      if (res.data.success && res.data.data) {
        const updatedEntry = res.data.data;
        setEntries((prev) => {
          const existingIndex = prev.findIndex((e) => {
            const entryDateStr = typeof e.date === 'string' ? e.date.split('T')[0] : new Date(e.date).toISOString().split('T')[0];
            return entryDateStr === dateStr;
          });
          
          if (existingIndex >= 0) {
            const newEntries = [...prev];
            newEntries[existingIndex] = updatedEntry;
            return newEntries;
          } else {
            return [...prev, updatedEntry];
          }
        });
      } else {
        // Reload if response format is unexpected
        loadProgress();
      }
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Không thể cập nhật';
      toast.error(message);
      // Reload on error to sync with server
      loadProgress();
    }
  };

  const addMealRow = () => setEditMeals([...editMeals, { time: '', mealId: '', completed: false }]);
  const addExerciseRow = () => setEditExercises([...editExercises, { time: '', exerciseId: '', completed: false }]);
  const removeMealRow = (idx: number) => setEditMeals(editMeals.filter((_, i) => i !== idx));
  const removeExerciseRow = (idx: number) => setEditExercises(editExercises.filter((_, i) => i !== idx));

  const prevWeek = () => {
    const newDate = new Date(weekStart);
    newDate.setDate(newDate.getDate() - 7);
    setCurrentDate(newDate);
  };

  const nextWeek = () => {
    const newDate = new Date(weekStart);
    newDate.setDate(newDate.getDate() + 7);
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  const isToday = (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isDayComplete = (entry: ProgressEntry | undefined): boolean => {
    if (!entry) return false;
    const hasMeals = entry.meals.length > 0;
    const hasExercises = entry.exercises.length > 0;
    
    if (!hasMeals && !hasExercises) return false;
    
    const allMealsComplete = !hasMeals || entry.meals.every((m) => m.completed);
    const allExercisesComplete = !hasExercises || entry.exercises.every((e) => e.completed);
    
    return allMealsComplete && allExercisesComplete;
  };

  // Kiểm tra xem đã đến giờ của meal/exercise chưa
  const canToggleCompletion = (date: Date, time: string): boolean => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const entryDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    
    // Nếu là ngày trong quá khứ, luôn cho phép tick
    if (entryDate < today) {
      return true;
    }
    
    // Nếu là ngày trong tương lai, không cho phép tick
    if (entryDate > today) {
      return false;
    }
    
    // Nếu là hôm nay, so sánh giờ hiện tại với giờ của meal/exercise
    if (!time) {
      return false;
    }
    
    const [hours, minutes] = time.split(':').map(Number);
    const scheduledTime = new Date(now);
    scheduledTime.setHours(hours, minutes, 0, 0);
    
    // Cho phép tick nếu thời gian hiện tại >= thời gian đã lên lịch
    return now >= scheduledTime;
  };

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Tiến trình</h2>
        <p className="text-gray-600">Theo dõi và quản lý tiến trình hàng ngày của bạn</p>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="flex justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <button onClick={prevWeek} className="p-2 hover:bg-gray-100 rounded-lg">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button onClick={goToToday} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
              Hôm nay
            </button>
            <button onClick={nextWeek} className="p-2 hover:bg-gray-100 rounded-lg">
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="ml-4 font-medium text-gray-700">
              {weekStart.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
          <button
            onClick={() => setShowApplyPlan(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-all"
          >
            <Plus className="h-5 w-5" />
            Áp dụng kế hoạch
          </button>
        </div>
      </div>

      {/* Calendar Week View */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Đang tải...</p>
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-3">
          {weekDays.map((date, idx) => {
            const entry = getEntryForDate(date);
            const isCurrentDay = isToday(date);
            const isComplete = isDayComplete(entry);
            return (
              <div
                key={idx}
                className={`bg-white rounded-lg shadow hover:shadow-lg transition-all overflow-hidden ${
                  isCurrentDay ? 'ring-2 ring-primary-500' : ''
                } ${isComplete ? 'border-2 border-green-500 bg-green-50' : ''}`}
              >
                {/* Date Header */}
                <div className={`p-2 border-b ${
                  isComplete 
                    ? 'bg-green-100 border-green-300' 
                    : isCurrentDay 
                      ? 'bg-primary-50' 
                      : 'bg-gray-50'
                }`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-xs text-gray-500 uppercase">{date.toLocaleDateString('vi-VN', { weekday: 'short' })}</div>
                      <div className={`text-lg font-bold ${
                        isComplete 
                          ? 'text-green-700' 
                          : isCurrentDay 
                            ? 'text-primary-700' 
                            : 'text-gray-900'
                      }`}>
                        {date.getDate()}
                        {isComplete && (
                          <span className="ml-1 text-green-600">✓</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleEditDay(date)}
                      className="p-1.5 hover:bg-gray-200 rounded text-gray-600 hover:text-gray-900"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Content */}
                <div className="p-2.5 space-y-2.5 max-h-[500px] overflow-y-auto">
                  {/* Meals */}
                  {entry && entry.meals.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="p-1 bg-orange-100 rounded-lg">
                          <Utensils className="h-3.5 w-3.5 text-orange-600" />
                        </div>
                        <span className="text-xs font-semibold text-gray-800">Bữa ăn</span>
                        {entry.meals.length > 0 && (
                          <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
                            {entry.meals.filter((m) => m.completed).length}/{entry.meals.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {entry.meals.map((meal, mealIdx) => {
                          // Handle both populated (object) and unpopulated (string) mealId
                          let mealData: Meal | undefined = undefined;
                          if (typeof meal.mealId === 'object' && meal.mealId !== null) {
                            // Already populated from backend
                            mealData = meal.mealId as Meal;
                          } else {
                            // Need to find from meals list
                            const mealIdStr = String(meal.mealId);
                            mealData = meals.find((m) => String(m._id) === mealIdStr);
                          }
                          const canToggle = canToggleCompletion(date, meal.time);
                          return (
                            mealData && (
                              <div
                                key={mealIdx}
                                className={`group relative flex items-center gap-2 p-2.5 rounded-lg transition-all duration-200 ${
                                  meal.completed
                                    ? 'bg-gradient-to-br from-green-50 via-green-50/80 to-emerald-50 border border-green-300/50 shadow-md shadow-green-100/30'
                                    : canToggle
                                      ? 'bg-gradient-to-br from-white to-orange-50/30 border border-orange-200/50 hover:border-orange-300 hover:shadow-lg hover:shadow-orange-100/50 shadow-sm'
                                      : 'bg-gradient-to-br from-white to-gray-50/30 border border-gray-200/50 opacity-60'
                                }`}
                              >
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleCompletion(date, 'meal', mealIdx);
                                  }}
                                  disabled={!canToggle && !meal.completed}
                                  className={`flex-shrink-0 transition-all duration-200 ${
                                    meal.completed
                                      ? 'hover:scale-110 cursor-pointer'
                                      : canToggle
                                        ? 'hover:scale-110 hover:bg-green-50 rounded-full p-1 cursor-pointer'
                                        : 'cursor-not-allowed opacity-50'
                                  }`}
                                  type="button"
                                  title={
                                    meal.completed
                                      ? 'Đánh dấu chưa hoàn thành'
                                      : canToggle
                                        ? 'Đánh dấu đã hoàn thành'
                                        : 'Chưa đến giờ! Bạn chỉ có thể đánh dấu sau khi đến giờ đã lên lịch.'
                                  }
                                >
                                  <div className={`p-1 rounded-full transition-all ${
                                    meal.completed 
                                      ? 'bg-green-500' 
                                      : canToggle
                                        ? 'bg-gray-200 group-hover:bg-green-100'
                                        : 'bg-gray-200'
                                  }`}>
                                    <CheckCircle2
                                      className={`h-4 w-4 transition-all ${
                                        meal.completed
                                          ? 'text-white fill-white'
                                          : canToggle
                                            ? 'text-gray-400 group-hover:text-green-500'
                                            : 'text-gray-300'
                                      }`}
                                    />
                                  </div>
                                </button>
                                <div
                                  className="flex-1 min-w-0 cursor-pointer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMeal(mealData);
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={`font-semibold text-sm transition-colors ${
                                        meal.completed
                                          ? 'text-gray-400 line-through'
                                          : 'text-gray-900 group-hover:text-orange-600'
                                      }`}
                                    >
                                      {mealData.name}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="flex items-center gap-1">
                                      <div className="w-1 h-1 rounded-full bg-orange-400"></div>
                                      <span className={`text-xs font-medium ${
                                        meal.completed ? 'text-gray-400 line-through' : 'text-gray-600'
                                      }`}>
                                        {meal.time}
                                      </span>
                                    </div>
                                    {!meal.completed && (
                                      <div className="flex items-center gap-1">
                                        <div className="w-1 h-1 rounded-full bg-orange-400"></div>
                                        <span className="text-xs font-medium text-orange-600">{mealData.calories} cal</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Exercises */}
                  {entry && entry.exercises.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="p-1 bg-blue-100 rounded-lg">
                          <Dumbbell className="h-3.5 w-3.5 text-blue-600" />
                        </div>
                        <span className="text-xs font-semibold text-gray-800">Bài tập</span>
                        {entry.exercises.length > 0 && (
                          <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
                            {entry.exercises.filter((e) => e.completed).length}/{entry.exercises.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {entry.exercises.map((ex, exIdx) => {
                          // Handle both populated (object) and unpopulated (string) exerciseId
                          let exData: Exercise | undefined = undefined;
                          if (typeof ex.exerciseId === 'object' && ex.exerciseId !== null) {
                            // Already populated from backend
                            exData = ex.exerciseId as Exercise;
                          } else {
                            // Need to find from exercises list
                            const exerciseIdStr = String(ex.exerciseId);
                            exData = exercises.find((e) => String(e._id) === exerciseIdStr);
                          }
                          const canToggle = canToggleCompletion(date, ex.time);
                          return (
                            exData && (
                              <div
                                key={exIdx}
                                className={`group relative flex items-center gap-2 p-2.5 rounded-lg transition-all duration-200 ${
                                  ex.completed
                                    ? 'bg-gradient-to-br from-green-50 via-green-50/80 to-emerald-50 border border-green-300/50 shadow-md shadow-green-100/30'
                                    : canToggle
                                      ? 'bg-gradient-to-br from-white to-blue-50/30 border border-blue-200/50 hover:border-blue-300 hover:shadow-lg hover:shadow-blue-100/50 shadow-sm'
                                      : 'bg-gradient-to-br from-white to-gray-50/30 border border-gray-200/50 opacity-60'
                                }`}
                              >
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleCompletion(date, 'exercise', exIdx);
                                  }}
                                  disabled={!canToggle && !ex.completed}
                                  className={`flex-shrink-0 transition-all duration-200 ${
                                    ex.completed
                                      ? 'hover:scale-110 cursor-pointer'
                                      : canToggle
                                        ? 'hover:scale-110 hover:bg-green-50 rounded-full p-1 cursor-pointer'
                                        : 'cursor-not-allowed opacity-50'
                                  }`}
                                  type="button"
                                  title={
                                    ex.completed
                                      ? 'Đánh dấu chưa hoàn thành'
                                      : canToggle
                                        ? 'Đánh dấu đã hoàn thành'
                                        : 'Chưa đến giờ! Bạn chỉ có thể đánh dấu sau khi đến giờ đã lên lịch.'
                                  }
                                >
                                  <div className={`p-1 rounded-full transition-all ${
                                    ex.completed 
                                      ? 'bg-green-500' 
                                      : canToggle
                                        ? 'bg-gray-200 group-hover:bg-green-100'
                                        : 'bg-gray-200'
                                  }`}>
                                    <CheckCircle2
                                      className={`h-4 w-4 transition-all ${
                                        ex.completed
                                          ? 'text-white fill-white'
                                          : canToggle
                                            ? 'text-gray-400 group-hover:text-green-500'
                                            : 'text-gray-300'
                                      }`}
                                    />
                                  </div>
                                </button>
                                <div
                                  className="flex-1 min-w-0 cursor-pointer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedExercise(exData);
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={`font-semibold text-sm transition-colors ${
                                        ex.completed
                                          ? 'text-gray-400 line-through'
                                          : 'text-gray-900 group-hover:text-blue-600'
                                      }`}
                                    >
                                      {exData.name}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="flex items-center gap-1">
                                      <div className="w-1 h-1 rounded-full bg-blue-400"></div>
                                      <span className={`text-xs font-medium ${
                                        ex.completed ? 'text-gray-400 line-through' : 'text-gray-600'
                                      }`}>
                                        {ex.time}
                                      </span>
                                    </div>
                                    {!ex.completed && (
                                      <div className="flex items-center gap-1">
                                        <div className="w-1 h-1 rounded-full bg-blue-400"></div>
                                        <span className="text-xs font-medium text-blue-600">{exData.caloriesBurned} cal</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(!entry || (entry.meals.length === 0 && entry.exercises.length === 0)) && (
                    <div className="text-center text-gray-400 text-xs py-8">Chưa có dữ liệu</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Apply Plan Modal */}
      {showApplyPlan && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold">Áp dụng kế hoạch</h3>
                <button onClick={() => setShowApplyPlan(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Loại kế hoạch</label>
                  <div className="flex gap-4">
                    <button
                      onClick={() => setApplyPlanType('daily')}
                      className={`px-4 py-2 rounded-lg border-2 ${
                        applyPlanType === 'daily'
                          ? 'border-primary-600 bg-primary-50 text-primary-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      Kế hoạch ngày
                    </button>
                    <button
                      onClick={() => setApplyPlanType('weekly')}
                      className={`px-4 py-2 rounded-lg border-2 ${
                        applyPlanType === 'weekly'
                          ? 'border-primary-600 bg-primary-50 text-primary-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      Kế hoạch tuần
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Chọn {applyPlanType === 'daily' ? 'kế hoạch ngày' : 'kế hoạch tuần'}
                  </label>
                  <select
                    value={selectedPlanId}
                    onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="">-- Chọn kế hoạch --</option>
                    {(applyPlanType === 'daily' ? dailyPlans : weeklyPlans).map((plan) => (
                      <option key={plan._id} value={plan._id}>
                        {plan.name}
                      </option>
                    ))}
                  </select>
                </div>

                {applyPlanType === 'daily' ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Ngày bắt đầu</label>
                      <input
                        type="date"
                        value={applyStartDate}
                        onChange={(e) => setApplyStartDate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Ngày kết thúc</label>
                      <input
                        type="date"
                        value={applyEndDate}
                        onChange={(e) => setApplyEndDate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Ngày bắt đầu tuần (Thứ 2)</label>
                    <input
                      type="date"
                      value={applyStartDate}
                      onChange={(e) => {
                        const selectedDate = new Date(e.target.value);
                        // Find the Monday of the week containing the selected date
                        const dayOfWeek = selectedDate.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
                        const isoDay = dayOfWeek === 0 ? 7 : dayOfWeek; // Convert to ISO day (Monday = 1, Sunday = 7)
                        const daysToMonday = isoDay - 1;
                        const monday = new Date(selectedDate);
                        monday.setDate(monday.getDate() - daysToMonday);
                        // Format as YYYY-MM-DD
                        const mondayStr = monday.toISOString().split('T')[0];
                        setApplyStartDate(mondayStr);
                      }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Hệ thống sẽ tự động chọn thứ 2 của tuần chứa ngày bạn chọn
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    onClick={() => setShowApplyPlan(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Hủy
                  </button>
                  <button onClick={handleApplyPlan} className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                    Áp dụng
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Day Modal */}
      {showEditDay && selectedDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-2xl font-bold">Chỉnh sửa ngày {formatDate(selectedDate)}</h3>
                  <button onClick={() => setShowEditDay(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="h-6 w-6" />
                  </button>
                </div>

                <div className="space-y-6">
                  {/* Meals */}
                  <div className="bg-white rounded-lg p-4 border">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                        <Utensils className="h-5 w-5" />
                        Bữa ăn
                      </h4>
                      <button onClick={addMealRow} className="px-3 py-1.5 text-sm bg-primary-50 text-primary-700 rounded hover:bg-primary-100">
                        + Thêm bữa
                      </button>
                    </div>
                    <div className="space-y-3">
                      {editMeals.map((meal, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="time"
                            value={meal.time}
                            onChange={(e) => setEditMeals(editMeals.map((m, i) => (i === idx ? { ...m, time: e.target.value } : m)))}
                            className="col-span-3 px-3 py-2 border rounded"
                          />
                          <select
                            value={meal.mealId || ''}
                            onChange={(e) => {
                              setEditMeals(editMeals.map((m, i) => (i === idx ? { ...m, mealId: e.target.value } : m)));
                            }}
                            className="col-span-8 px-3 py-2 border rounded"
                          >
                            <option value="">Chọn món ăn</option>
                            {extendedMeals.map((m) => (
                              <option key={m._id} value={String(m._id)}>
                                {m.name} — {m.calories} cal
                              </option>
                            ))}
                          </select>
                        <button onClick={() => removeMealRow(idx)} className="col-span-1 px-3 py-2 bg-red-50 text-red-600 rounded hover:bg-red-100">
                          X
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Exercises */}
                <div className="bg-white rounded-lg p-4 border">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                      <Dumbbell className="h-5 w-5" />
                      Bài tập
                    </h4>
                    <button
                      onClick={addExerciseRow}
                      className="px-3 py-1.5 text-sm bg-primary-50 text-primary-700 rounded hover:bg-primary-100"
                    >
                      + Thêm bài tập
                    </button>
                  </div>
                  <div className="space-y-3">
                    {editExercises.map((ex, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="time"
                          value={ex.time}
                          onChange={(e) => setEditExercises(editExercises.map((ex, i) => (i === idx ? { ...ex, time: e.target.value } : ex)))}
                          className="col-span-3 px-3 py-2 border rounded"
                        />
                        <select
                          value={ex.exerciseId}
                          onChange={(e) => setEditExercises(editExercises.map((ex, i) => (i === idx ? { ...ex, exerciseId: e.target.value } : ex)))}
                          className="col-span-8 px-3 py-2 border rounded"
                        >
                          <option value="">Chọn bài tập</option>
                          {exercises.map((e) => (
                            <option key={e._id} value={String(e._id)}>
                              {e.name} — {e.caloriesBurned} cal
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => removeExerciseRow(idx)}
                          className="col-span-1 px-3 py-2 bg-red-50 text-red-600 rounded hover:bg-red-100"
                        >
                          X
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Ghi chú</label>
                  <textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    rows={3}
                    placeholder="Thêm ghi chú cho ngày này..."
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button onClick={() => setShowEditDay(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                    Hủy
                  </button>
                  <button onClick={handleSaveDay} className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                    Lưu
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Meal Detail Modal */}
      {selectedMeal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedMeal(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold">{selectedMeal.name}</h3>
                <button onClick={() => setSelectedMeal(null)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              {selectedMeal.image && (
                <div className="mb-4">
                  <img src={selectedMeal.image} alt={selectedMeal.name} className="w-full h-48 object-cover rounded-lg" />
                </div>
              )}

              {selectedMeal.description && (
                <p className="text-gray-600 mb-4">{selectedMeal.description}</p>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Calories</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedMeal.calories}</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Carbs</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedMeal.carbs}g</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Protein</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedMeal.protein}g</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Fat</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedMeal.fat}g</div>
                </div>
              </div>

              {selectedMeal.weightGrams && (
                <div className="mt-4 bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Khối lượng</div>
                  <div className="text-xl font-bold text-gray-900">{selectedMeal.weightGrams}g</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exercise Detail Modal */}
      {selectedExercise && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedExercise(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <h3 className="text-2xl font-bold">{selectedExercise.name}</h3>
                  {selectedExercise.difficulty && (
                    <span className="px-3 py-1 bg-primary-100 text-primary-700 text-sm rounded capitalize">
                      {selectedExercise.difficulty === 'basic' ? 'Cơ bản' : selectedExercise.difficulty === 'intermediate' ? 'Trung bình' : 'Nâng cao'}
                    </span>
                  )}
                </div>
                <button onClick={() => setSelectedExercise(null)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              {selectedExercise.description && (
                <div className="mb-4">
                  <div className="text-gray-600 text-sm mb-2">Mô tả</div>
                  <div 
                    className="text-gray-700 prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: selectedExercise.description }}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Thời gian</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedExercise.durationMinutes} phút</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm mb-1">Calo đốt cháy</div>
                  <div className="text-2xl font-bold text-gray-900">{selectedExercise.caloriesBurned}</div>
                </div>
              </div>

              {selectedExercise.videoUrl && (
                <div className="mt-4">
                  <a
                    href={selectedExercise.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    <span>Xem video hướng dẫn</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Progress;

